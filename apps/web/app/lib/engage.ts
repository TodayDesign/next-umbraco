import { cookies, headers as requestHeaders } from "next/headers";

// Base URL of the Umbraco host that serves the Engage headless API. Same origin
// as the Content Delivery API (see lib/umbraco.ts).
export const ENGAGE_BASE =
  process.env.NEXT_PUBLIC_UMBRACO_URL ?? "http://localhost:8080";

// Cookie holding the Umbraco Engage "External Visitor Id". It is httpOnly — only
// the server touches it: the tracking Route Handler (/api/engage/track) writes it,
// and the SSR content fetch reads it to request the visitor's personalised
// segment variant from the Delivery API.
export const ENGAGE_VISITOR_COOKIE = "engage_vid";

const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

// Reads the current visitor's Engage id from the incoming request cookies.
// Returns undefined on a visitor's very first request, before any pageview has
// been tracked — in that case the Delivery API simply returns the default variant.
export async function getVisitorId(): Promise<string | undefined> {
  return (await cookies()).get(ENGAGE_VISITOR_COOKIE)?.value;
}

export async function setVisitorId(externalVisitorId: string): Promise<void> {
  (await cookies()).set(ENGAGE_VISITOR_COOKIE, externalVisitorId, {
    httpOnly: true,
    maxAge: VISITOR_COOKIE_MAX_AGE,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearVisitorId(): Promise<void> {
  (await cookies()).delete(ENGAGE_VISITOR_COOKIE);
}

/**
 * Records a pageview with Engage and returns the visitor id it assigns.
 *
 * Uses the `/server` tracking endpoint so the real user agent and client IP can be attached —
 * the browser-facing `/client` endpoint cannot do that. The user agent matters more than it
 * looks: Engage classifies visitors by it and skips personalisation for anything it reads as a
 * bot, which is why Node's default `user-agent: node` must never reach it.
 */
export async function trackPageview({
  url,
  referrerUrl = "",
  existingVisitorId,
}: {
  url: string;
  referrerUrl?: string;
  existingVisitorId?: string;
}): Promise<string | null> {
  const incoming = await requestHeaders();

  // Engage's /server endpoint rejects an empty/invalid client address with a 500
  // ("Invalid IP Address supplied"). Behind a proxy/CDN in production this comes from
  // x-forwarded-for; in local dev there is no proxy, so fall back to loopback.
  const clientAddress =
    incoming.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    incoming.get("x-real-ip")?.trim() ||
    "127.0.0.1";

  // One attempt, optionally attributed to a visitor Engage already knows.
  const post = async (visitorId?: string): Promise<string | null> => {
    try {
      const res = await fetch(
        `${ENGAGE_BASE}/umbraco/engage/api/v1/analytics/pageview/trackpageview/server`,
        {
          body: JSON.stringify({
            browserUserAgent: incoming.get("user-agent") ?? "",
            referrerUrl,
            remoteClientAddress: clientAddress,
            url,
          }),
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            ...(visitorId ? { "External-Visitor-Id": visitorId } : {}),
          },
          method: "POST",
        }
      );

      if (!res.ok) {
        return null;
      }

      const { externalVisitorId } = (await res.json()) as {
        externalVisitorId?: string;
        pageviewId?: string;
      };
      return externalVisitorId ?? null;
    } catch {
      // Tracking is best-effort: a tracking failure must never break a page or a sign-in.
      return null;
    }
  };

  const tracked = await post(existingVisitorId);
  if (tracked || !existingVisitorId) {
    return tracked;
  }

  // Attributing to that visitor failed. The usual cause is an id Engage no longer knows —
  // a cookie that outlived the Engage database it was minted from. Retrying anonymously
  // makes Engage issue a fresh id, which the caller stores in place of the dead one; without
  // this the visitor keeps presenting the same unknown id and never gets personalised again.
  return await post();
}
