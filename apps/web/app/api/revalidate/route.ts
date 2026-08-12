import { revalidateTag } from "next/cache";
import { CACHE_TAG, contentTag } from "../../lib/umbraco";

// Umbraco calls this on publish and unpublish (see the notification handler in
// MyDockerProject/Revalidation/NextjsRevalidation.cs), which is what makes the published cache
// layer safe to keep for days: freshness is pushed, not polled.
//
// `revalidateTag(tag, "max")` marks the tag stale with stale-while-revalidate semantics — the
// next visitor is served the cached copy while the new one is fetched behind them. The bare
// one-argument form is deprecated in this version.
//
// If the editor-facing "publish, refresh, see it" moment matters more than that first visitor's
// latency, pass `{ expire: 0 }` instead so the next request blocks on a fresh fetch. Editors have
// /draft preview for their own in-progress work, so stale-while-revalidate is the better default.
const REVALIDATE_PROFILE = "max";

const TRAILING_SLASHES = /\/+$/;
const LEADING_SLASH = /^\//;

interface UmbracoWebhookPayload {
  // Umbraco sends the content item; only its route matters here.
  route?: { path?: string };
  // Fallback shapes seen across webhook event types.
  url?: string;
}

function pathFrom(payload: UmbracoWebhookPayload): string | null {
  const raw = payload.route?.path ?? payload.url;
  if (!raw) {
    return null;
  }
  // Umbraco reports "/about-us/"; cache tags are keyed on the un-slashed form the router uses.
  const trimmed = raw.replace(TRAILING_SLASHES, "");
  return trimmed.length > 0 ? trimmed : "/";
}

export async function POST(request: Request) {
  // Same shared secret as preview. A webhook that anyone can call is a cache-flush endpoint that
  // anyone can call.
  const secret =
    request.headers.get("x-revalidate-secret") ??
    new URL(request.url).searchParams.get("secret");

  if (!secret || secret !== process.env.UMBRACO_PREVIEW_SECRET) {
    return Response.json({ revalidated: false }, { status: 401 });
  }

  let payload: UmbracoWebhookPayload = {};
  try {
    payload = (await request.json()) as UmbracoWebhookPayload;
  } catch {
    // A webhook with no body still means "something changed" — fall through to the broad tag.
  }

  const path = pathFrom(payload);
  const tags: string[] = [
    CACHE_TAG.all,
    CACHE_TAG.navigation,
    CACHE_TAG.resources,
  ];

  // Publishing changes the menu and the listing as well as the page itself, so the coarse tags go
  // regardless. The per-path tag is what stops one publish discarding every other page's body.
  if (path) {
    tags.push(contentTag(path === "/" ? "" : path.replace(LEADING_SLASH, "")));
  }

  for (const tag of tags) {
    revalidateTag(tag, REVALIDATE_PROFILE);
  }

  return Response.json({ path, revalidated: true, tags });
}
