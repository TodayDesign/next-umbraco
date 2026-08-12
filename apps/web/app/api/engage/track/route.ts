import { NextResponse } from "next/server";
import { getVisitorId, setVisitorId, trackPageview } from "../../../lib/engage";

// Client-driven pageview tracking for Umbraco Engage (headless).
//
// The browser POSTs the visited URL here on initial load and on every client-side
// navigation (see components/engage-tracker.tsx). We forward it to Engage and persist the
// returned External Visitor Id as an httpOnly cookie; subsequent SSR renders read that
// cookie to request the visitor's personalised content.
export async function POST(request: Request) {
  let body: { url?: string; referrerUrl?: string } = {};
  try {
    body = await request.json();
  } catch {
    // Missing/invalid body is treated as an empty request below.
  }

  if (!body.url) {
    return NextResponse.json({ error: "url is required" }, { status: 400 });
  }

  const existingVisitorId = await getVisitorId();
  const externalVisitorId = await trackPageview({
    existingVisitorId,
    referrerUrl: body.referrerUrl ?? "",
    url: body.url,
  });

  if (!externalVisitorId) {
    return NextResponse.json({ ok: false }, { status: 200 });
  }

  // Store/refresh the visitor id so the next SSR render can personalise.
  if (externalVisitorId !== existingVisitorId) {
    await setVisitorId(externalVisitorId);
  }

  return NextResponse.json({ ok: true });
}
