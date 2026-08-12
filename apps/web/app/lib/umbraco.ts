import { cacheLife, cacheTag } from "next/cache";
import { draftMode, headers as requestHeaders } from "next/headers";
import { cache } from "react";
import { type Audience, getAudienceToken } from "./audience";
import { getVisitorId } from "./engage";
import { getMemberClaimsToken } from "./member-claims";

// The single boundary between the front end and Umbraco. Everything the app knows about the
// CMS — content, navigation, breadcrumbs, listings — is shaped here, so components deal in
// this module's types and never in Delivery API responses.
//
// THREE LAYERS, KEPT APART ON PURPOSE
//
//   published    `use cache`, keyed by AUDIENCE. No cookies, no request headers, no Draft Mode —
//                none of which are allowed inside a cached scope anyway. Freshness comes from tag
//                revalidation on publish (see app/api/revalidate/route.ts), not from a polling
//                window.
//   personalised Visitor + member context, never cached, always inside a Suspense boundary.
//                One request per page render, and the only thing standing between a visitor and
//                a fully cached page.
//   preview      Draft version, optional forced segment. Never cached. Reached only via /draft.
//
// AUDIENCE IS NOT PERSONALISATION
//
// Every published fetch takes an `Audience` — the visitor's D365 segments — because Umbraco gates
// content on them (see MyDockerProject/Authorization). That decides what is READABLE, and it is
// enforced by the CMS: a wrong or absent audience gets 401/403 and an index that omits the
// content, not a softer variant. Personalisation decides which VARIANT of readable content to
// show and lives entirely in the block fetch below.
//
// Caching survives because the audience is a small closed set — one entry per distinct segment
// combination plus anonymous, not one per visitor.
//
// Keeping them apart is what makes caching possible at all. A single segment-varying property on
// the page doctype would force the page fetch to carry visitor context, making the whole document
// uncacheable and costing every visitor a full Delivery API round trip on every page.

// Node's fetch sends `user-agent: node` by default, and Umbraco classifies visitors by user
// agent — that value is treated as a bot, and personalisation is skipped for bots entirely.
// So a server-side Delivery API call must present the real visitor's user agent. This
// fallback only applies when the incoming request somehow has none.
const FALLBACK_USER_AGENT =
  "Mozilla/5.0 (compatible) ABCDE-Frontend/1.0 (+server-side render)";

const UMBRACO_URL =
  process.env.NEXT_PUBLIC_UMBRACO_URL ?? "http://localhost:8080";

const DELIVERY_API = `${UMBRACO_URL}/umbraco/delivery/api/v2/content`;

// Page size for list queries. A demo site sits well inside this; anything beyond is dropped
// rather than silently paginated.
const MAX_ITEMS = 200;

// Cache tags for the published layer. Umbraco calls /api/revalidate on publish and unpublish, so
// invalidation is push-based; the `cacheLife` profile below is only a safety net for a webhook
// that never arrives, which is why it can be generous.
export const CACHE_TAG = {
  /** Every cached CMS response. The blunt instrument, used when a webhook names no path. */
  all: "umbraco",
  /** The navigation menu. */
  navigation: "umbraco-navigation",
  /** The resource listing. */
  resources: "umbraco-resources",
} as const;

/** Per-path tag, so publishing one page does not invalidate the whole site. */
export function contentTag(path: string): string {
  return `umbraco-content:${path === "" ? "/" : path}`;
}

// Content type aliases the front end branches on. Kept here so the alias strings live in the
// CMS layer rather than in components.
export const CONTENT_TYPE = {
  blocks: "blocks",
  page: "page",
  resource: "resource",
  resourceList: "resourceList",
  resourcesForYou: "resourcesForYou",
  settings: "settings",
} as const;

// Content that exists to be composed into pages, not browsed to. These live under the Settings
// root, which is a sibling of Home rather than a child — so they never reach the navigation
// query. They ARE still routable, though: a second root's children resolve at the top level
// (e.g. /blocks/resources-for-you), so the catch-all route 404s them explicitly.
const NON_ROUTABLE: ReadonlySet<string> = new Set([
  CONTENT_TYPE.settings,
  CONTENT_TYPE.blocks,
  CONTENT_TYPE.resourcesForYou,
]);

export function isRoutable(contentType: string): boolean {
  return !NON_ROUTABLE.has(contentType);
}

const TRAILING_SLASHES = /\/+$/;

/** A resource, as shown on a card. */
export interface UmbracoResource {
  id: string;
  name: string;
  properties?: {
    summary?: string | null;
    category?: string | null;
  };
  route?: { path?: string };
}

/** A reference to a block node, as it arrives on a page's `resourceBlock` property. */
export interface UmbracoBlockRef {
  contentType: string;
  id: string;
  name: string;
}

/**
 * A `resourcesForYou` block, fetched in its own right.
 *
 * Every property here varies by segment, wording included — so which heading and which
 * resources arrive is decided by Engage's rules against the signed member claims, and the front
 * end renders whatever came back without branching on who the visitor is.
 */
export interface UmbracoResourceBlock {
  contentType: string;
  id: string;
  name: string;
  properties?: {
    heading?: string | null;
    intro?: string | null;
    resources?: UmbracoResource[] | null;
  };
}

export interface UmbracoContent {
  contentType: string;
  name: string;
  properties?: Record<string, unknown> & {
    content?: { markup?: string };
    // Present on the `resource` content type, absent elsewhere. A resource has no rich text
    // of its own, so these are all its page body has to show.
    summary?: string | null;
    category?: string | null;
    // A reference to a block, NOT the block's content. Deliberately not segment-varying: the
    // reference is the same for every visitor, so this document stays cacheable and all the
    // personalisation happens in the separate block fetch. Capped at one in the CMS, but the
    // Delivery API returns MultiNodeTreePicker values as an array.
    resourceBlock?: UmbracoBlockRef[] | null;
  };
  route?: { path?: string };
}

/** A single navigation entry. The menu is one level deep, so there are no children. */
export interface NavItem {
  /** Site-relative href with no trailing slash — e.g. `/resources`. */
  href: string;
  id: string;
  name: string;
}

// Options for a Delivery API item request.
interface DeliveryItemOptions {
  culture?: string;
  // Value for the Delivery API's `expand` parameter, e.g. "properties[resources]".
  expand?: string;
  // Attach visitor and member context so the CMS resolves a segment variant. Opt-in: without
  // it the request is anonymous and the response is cacheable.
  personalise?: boolean;
  // Umbraco segment alias (e.g. "engage_personalization_1") to render explicitly, rather
  // than letting the CMS resolve one. Honoured ONLY in preview — see below.
  segment?: string;
}

interface DeliveryListItem {
  contentType: string;
  id: string;
  name: string;
  properties?: UmbracoResource["properties"];
  route?: { path?: string };
}

// Umbraco returns route paths with a trailing slash (`/about-us/`). Next's catch-all route
// matches the un-slashed form, so normalise once and use the result as the href.
function normalisePath(path: string): string {
  const trimmed = path.replace(TRAILING_SLASHES, "");
  return trimmed.length > 0 ? trimmed : "/";
}

function toNavItem(item: DeliveryListItem): NavItem {
  return {
    href: normalisePath(item.route?.path ?? ""),
    id: item.id,
    name: item.name,
  };
}

/**
 * Headers for a published request. Deliberately synchronous and request-free: no cookies, no
 * incoming headers, no Draft Mode — none of which may be touched inside a `use cache` scope.
 */
function publishedHeaders(culture?: string): Record<string, string> {
  return {
    // Only needed for multi-site setups — identifies which site root to resolve against.
    // "Start-Item": "home",
    "Accept-Language": culture && culture.length > 0 ? culture : "en-US",
    "User-Agent": FALLBACK_USER_AGENT,
  };
}

/**
 * Headers for a published request made ON BEHALF OF AN AUDIENCE, so Umbraco returns the gated
 * content that audience may read.
 *
 * Still cacheable: the token is derived from the audience, which is the cache key, so every
 * response this produces is shared by exactly the visitors entitled to it. Anonymous callers send
 * no token and get only ungated content.
 */
async function audienceHeaders(
  audience: Audience,
  culture?: string
): Promise<Record<string, string>> {
  const headers = publishedHeaders(culture);

  const token = await getAudienceToken(audience);
  if (token) {
    headers["X-Member-Claims"] = token;
  }

  return headers;
}

/**
 * Headers for a request that must NOT be cached — personalised or preview.
 *
 * Forwards the real browser user agent, which matters more than it looks: Engage classifies
 * visitors by it and skips personalisation entirely for anything it reads as a bot, so Node's
 * default `user-agent: node` would silently disable the whole feature.
 *
 * Draft Mode swaps the request to the unpublished version, which requires the API key — without
 * it, unpublished content is silently excluded from the response.
 */
async function dynamicHeaders(
  preview: boolean,
  culture?: string
): Promise<Record<string, string>> {
  const headers = publishedHeaders(culture);

  const incoming = await requestHeaders();
  headers["User-Agent"] = incoming.get("user-agent") ?? FALLBACK_USER_AGENT;

  if (preview) {
    headers.Preview = "true";
    if (process.env.UMBRACO_DELIVERY_API_KEY) {
      headers["Api-Key"] = process.env.UMBRACO_DELIVERY_API_KEY;
    }
  }

  return headers;
}

/**
 * Runs a Delivery API list query against published content.
 *
 * Carries no visitor or member context: the queries built on this — navigation, breadcrumbs, the
 * resource listing — are the same for everyone. Cached, so the menu costs one Delivery API call
 * per publish rather than one per request.
 *
 * Preview intentionally sees the PUBLISHED tree here. Draft Mode cannot be read inside a cached
 * scope, and an editor previewing a page cares about that page's draft body, not about a draft
 * menu around it — that arrives through the uncached item fetch.
 */
async function fetchPublishedList(
  audience: Audience,
  params: [string, string][]
): Promise<DeliveryListItem[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CACHE_TAG.all);

  const query = new URLSearchParams([...params, ["take", String(MAX_ITEMS)]]);

  try {
    const res = await fetch(`${DELIVERY_API}?${query}`, {
      headers: await audienceHeaders(audience),
    });

    if (!res.ok) {
      return [];
    }

    const { items } = (await res.json()) as { items: DeliveryListItem[] };
    return items;
  } catch {
    // Umbraco being unreachable should cost the visitor a menu or a listing, not the whole
    // page.
    return [];
  }
}

function itemUrl(idOrPath: string, expand?: string): string {
  // The Delivery API returns picked items (MultiNodeTreePicker) with their route and name but
  // an EMPTY `properties` object unless the property is expanded. The block fetch needs this
  // or resource cards would have no summary or category. A page fetch does not: it only needs
  // the block's id, which arrives unexpanded.
  const query = new URLSearchParams(expand ? { expand } : {});
  return `${DELIVERY_API}/item/${idOrPath}${query.size > 0 ? `?${query}` : ""}`;
}

async function readItem(res: Response): Promise<UmbracoContent | null> {
  if (res.status === 404) {
    return null; // unpublished or doesn't exist
  }
  // Gated content the caller may not read. Umbraco distinguishes "no credentials" (401) from
  // "credentials, wrong audience" (403); the front end deliberately does not. Both become the
  // same not-found the caller would get for a page that was never there, because the existence
  // of restricted material is itself something the wrong audience should not learn.
  if (res.status === 401 || res.status === 403) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Umbraco ${res.status}`);
  }
  return await res.json();
}

/**
 * A published item by route path. Cached, and tagged per path so publishing one page does not
 * invalidate the rest of the site.
 */
async function fetchPublishedItem(
  audience: Audience,
  path: string
): Promise<UmbracoContent | null> {
  "use cache";
  cacheLife("days");
  cacheTag(CACHE_TAG.all, contentTag(path));

  return await readItem(
    await fetch(itemUrl(path), { headers: await audienceHeaders(audience) })
  );
}

/**
 * A single item WITH request context — personalised, preview, or both. Never cached.
 */
async function fetchDynamicItem(
  idOrPath: string,
  { culture, expand, personalise, segment }: DeliveryItemOptions = {}
): Promise<UmbracoContent | null> {
  const { isEnabled: preview } = await draftMode();

  // `Forced-Segment` is deliberately gated on Draft Mode. An editor previewing a variant
  // is the one legitimate case for the front end choosing a segment; on a public request it
  // would let any caller render any audience's content by adding a query parameter, and it
  // would take personalisation authority away from the CMS's rules. Draft Mode requires the
  // shared preview secret (see api/preview/route.ts), so this cannot be reached publicly.
  const forcedSegment = preview && segment ? segment : undefined;

  const headers = await dynamicHeaders(preview, culture);

  if (forcedSegment) {
    // Ask for this exact variant. Visitor and member context are suppressed below so the
    // editor sees the segment they asked for, not one coloured by their own session.
    headers["Forced-Segment"] = forcedSegment;
  }

  const wantsVisitorContext = personalise === true && !forcedSegment;

  const visitorId = wantsVisitorContext ? await getVisitorId() : undefined;
  const memberClaims = wantsVisitorContext
    ? await getMemberClaimsToken()
    : null;

  if (visitorId) {
    // Identifies the visitor so the CMS can resolve their profile and evaluate segment
    // rules against it.
    headers["External-Visitor-Id"] = visitorId;
  }

  if (memberClaims) {
    // Signed D365 member context. The custom `D365Segment` rule in Umbraco reads and
    // verifies this, so the CMS decides which segment applies — the frontend never picks
    // a variant itself. That is what keeps admin-authored rules in charge, and lets a
    // D365 segment be combined with native parameters like time of day.
    headers["X-Member-Claims"] = memberClaims;
  }

  const url = itemUrl(idOrPath, expand);

  // Personalised responses must never enter any cache — otherwise one member's variant would be
  // served to every visitor.
  const fetchOptions = { cache: "no-store" as const, headers };

  let res = await fetch(url, fetchOptions);

  // A visitor id Umbraco does not recognise makes the Delivery API 404 the item ITSELF,
  // not just its personalisation — so a visitor whose cookie outlived the Engage database
  // it was minted from would get "page not found" for content that plainly exists. Retry
  // once as an anonymous visitor: serving the content unpersonalised beats not serving it.
  // The dead cookie is then replaced by the tracker, which recovers from the same
  // condition — see trackPageview in lib/engage.ts.
  if (res.status === 404 && visitorId) {
    const { "External-Visitor-Id": _dropped, ...anonymous } = headers;
    res = await fetch(url, { ...fetchOptions, headers: anonymous });
  }

  return await readItem(res);
}

/**
 * A published page by route path, as one audience may read it.
 *
 * Carries no per-VISITOR context by design: within an audience the page document is identical for
 * everyone — personalisation lives on the block it references, fetched separately — so this is
 * cached, which is what lets a page render without touching Umbraco at all.
 *
 * Returns null when the page is gated and this audience may not read it, exactly as it does for a
 * page that does not exist. Callers `notFound()` on null and so need no gating logic of their own.
 *
 * Still memoised per request: `generateMetadata` and the page body both ask for the same item.
 */
export const getContentByPath = cache((audience: Audience, path: string) =>
  fetchPublishedItem(audience, path)
);

/**
 * A `resourcesForYou` block by key. THE personalised fetch — the only one carrying visitor and
 * member context, and therefore the only uncached request a public page render makes.
 *
 * `segment` is honoured in preview only (see the gate in `fetchDynamicItem`), so an editor
 * previewing a page as a given audience sees that audience's block.
 */
export async function getResourceBlock(
  id: string,
  segment?: string
): Promise<UmbracoResourceBlock | null> {
  const block = await fetchDynamicItem(encodeURIComponent(id), {
    expand: "properties[resources]",
    personalise: true,
    segment,
  });

  return block as UmbracoResourceBlock | null;
}

// Used by the preview/draft routes, which are the only callers permitted to name a segment.
// The `segment` gate in `fetchDynamicItem` still applies, so this only forces a variant when
// Draft Mode is genuinely on.
export const getContentById = cache(
  (id: string, culture?: string, segment?: string) =>
    fetchDynamicItem(encodeURIComponent(id), { culture, segment })
);

// Tagged separately from other published queries so publishing a page can invalidate the menu
// without discarding every cached page body, and vice versa.
async function fetchNavigationList(
  audience: Audience
): Promise<DeliveryListItem[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CACHE_TAG.all, CACHE_TAG.navigation);

  return await fetchPublishedList(audience, [
    ["fetch", "children:/"],
    ["sort", "sortOrder:asc"],
  ]);
}

async function fetchResourceList(
  audience: Audience
): Promise<DeliveryListItem[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CACHE_TAG.all, CACHE_TAG.resources);

  return await fetchPublishedList(audience, [
    ["filter", `contentType:${CONTENT_TYPE.resource}`],
    ["sort", "name:asc"],
  ]);
}

/**
 * The site navigation: the pages directly below Home, in back-office sort order. Home
 * itself is excluded — it is the logo link, not a menu item.
 *
 * Gated sections this audience may not read are absent, because Umbraco filters them out of the
 * query rather than the front end filtering them out of the response. So the menu never advertises
 * a page that would 404 on click, and never has to be kept in step with the access rules by hand.
 *
 * Blocks and the Settings root never appear: Settings is a SIBLING root of Home, not a child, so
 * `children:/` cannot see it. That is the main reason blocks live where they do — no exclusion
 * filter is needed here at all.
 *
 * One level deep by design. Deeper pages are still routable and still get breadcrumbs; they
 * are simply not in the menu.
 *
 * Memoised so the header and footer share a single fetch per render.
 */
export const getNavigation = cache(
  async (audience: Audience): Promise<NavItem[]> => {
    const items = await fetchNavigationList(audience);

    return items.map(toNavItem);
  }
);

/**
 * The breadcrumb trail for a route path: its ancestors below Home, followed by the page
 * itself. Empty for the home page, so the caller can skip the breadcrumbs entirely.
 */
export const getTrail = cache(
  async (
    audience: Audience,
    routePath: string,
    name: string
  ): Promise<NavItem[]> => {
    const href = normalisePath(routePath);
    if (href === "/") {
      return [];
    }

    const ancestors = await fetchPublishedList(audience, [
      ["fetch", `ancestors:${href}`],
      ["sort", "level:asc"],
    ]);

    return [
      // The site root is an ancestor of everything, but "Home" is rendered separately as
      // the trail's fixed first crumb, so drop it here.
      ...ancestors
        .filter((item) => normalisePath(item.route?.path ?? "") !== "/")
        .map(toNavItem),
      { href, id: href, name },
    ];
  }
);

/**
 * Every resource in the site, alphabetically. The listing page renders all of them rather
 * than a picked subset, which is what makes room for filtering later — the filter narrows
 * this set instead of the CMS curating it.
 */
export const getResources = cache(
  async (audience: Audience): Promise<UmbracoResource[]> => {
    const items = await fetchResourceList(audience);

    return items.map((item) => ({
      id: item.id,
      name: item.name,
      properties: item.properties,
      route: item.route,
    }));
  }
);
