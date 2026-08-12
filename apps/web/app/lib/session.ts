import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { cookies, headers as requestHeaders } from "next/headers";
import { clearVisitorId, setVisitorId, trackPageview } from "./engage";

// Stateless session, following the pattern Next documents for this version
// (node_modules/next/dist/docs/01-app/02-guides/authentication.md): a signed JWT in an
// httpOnly cookie, no database.
//
// The payload deliberately carries only the CRM member id — not their email or any other
// personal detail — per that guide's guidance on minimising session contents. The member's
// profile is always fetched live from the CRM (see lib/crm.ts).

const SESSION_COOKIE = "abcde_session";
const SESSION_TTL_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const secret = new TextEncoder().encode(
  process.env.SESSION_SECRET ?? "dev-only-session-secret-change-me"
);

export interface SessionPayload {
  memberId: string;
}

// Engage records the pageview against a URL, so it needs the site's own origin rather than
// Umbraco's. Derived from the request to avoid another environment variable.
async function siteOrigin(): Promise<string> {
  const incoming = await requestHeaders();
  const host = incoming.get("host") ?? "localhost:3000";
  const proto =
    incoming.get("x-forwarded-proto") ??
    (process.env.NODE_ENV === "production" ? "https" : "http");
  return `${proto}://${host}`;
}

function encrypt(payload: SessionPayload, expiresAt: Date): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(secret);
}

export async function decrypt(token?: string): Promise<SessionPayload | null> {
  if (!token) {
    return null;
  }
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });
    return typeof payload.memberId === "string"
      ? { memberId: payload.memberId }
      : null;
  } catch {
    // Expired, tampered with, or signed by a different secret — all mean "no session".
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  return decrypt((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function createSession(memberId: string): Promise<void> {
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * MS_PER_DAY);
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE, await encrypt({ memberId }, expiresAt), {
    expires: expiresAt,
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  // Start a fresh Engage visitor on every identity change. Engage caches evaluated
  // segment-rule results against the visitor profile
  // (PersonalizationVisitorProfile.SegmentRuleResults), so reusing one visitor id across
  // logins would serve the previous member's cached variant. A new visitor also stops an
  // anonymous browsing profile being absorbed into an authenticated one, and stops one
  // member's profile leaking to the next on a shared browser.
  //
  // Minted here rather than left to the client-side tracker: Engage only resolves
  // personalisation for a visitor it already knows, so waiting for the tracker would leave
  // the first page after sign-in unpersonalised.
  await clearVisitorId();
  const visitorId = await trackPageview({ url: `${await siteOrigin()}/` });
  if (visitorId) {
    await setVisitorId(visitorId);
  }
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  await clearVisitorId();
}
