import { Skeleton } from "@repo/ui/components/skeleton";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentView } from "../components/content-view";
import { ANONYMOUS, getAudience } from "../lib/audience";
import { getContentByPath, isRoutable } from "../lib/umbraco";

interface UmbracoPageProps {
  params: Promise<{ slug?: string[] }>;
}

/**
 * One hardcoded param: the home page.
 *
 * With Cache Components a dynamic route must prerender at least one param — returning `[]` is an
 * error (`empty-generate-static-params`). Enumerating every published path would work, but it
 * would make `next build` depend on a reachable CMS for no real gain: every path NOT listed here
 * still renders on its first visit and is cached from then on, and `revalidateTag` keeps all of
 * them fresh either way.
 *
 * Hardcoded rather than fetched so the enumeration itself costs no CMS call. Prerendering home
 * does read the CMS once at build — unavoidable, since the shell contains CMS content.
 */
export function generateStaticParams() {
  return [{ slug: [] }];
}

// Deliberately resolved as ANONYMOUS rather than for the current visitor. Reading the session
// here would make the metadata of every route depend on the request, and the title of a gated
// page is not worth that — a member who may read the page still gets the right title from the
// body's own fetch. A page they may NOT read resolves to nothing here, which is the correct
// answer anyway.
export async function generateMetadata({
  params,
}: UmbracoPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getContentByPath(ANONYMOUS, (slug ?? []).join("/"));

  return data ? { title: data.name } : {};
}

async function PageBody({ params }: UmbracoPageProps) {
  const { slug } = await params;
  // Read outside the cached fetch — the session is unreachable inside it, which is what stops
  // one audience's cached page being handed to another.
  const audience = await getAudience();
  const data = await getContentByPath(audience, (slug ?? []).join("/"));

  // Three different "no page" cases, deliberately collapsed into one response:
  //
  //   * no such page
  //   * gated, and this audience may not read it (lib/umbraco.ts maps 401/403 to null)
  //   * not routable — blocks and the Settings root live outside the editorial tree but are
  //     still addressable, since a second root's children resolve at the top level, so
  //     /blocks/resources-for-you would otherwise render as a page
  //
  // The first two must be indistinguishable: telling the wrong audience that a page exists but
  // is off-limits leaks the one thing gating is meant to hide.
  if (!(data && isRoutable(data.contentType))) {
    notFound();
  }

  return <ContentView audience={audience} data={data} />;
}

export default function UmbracoPage({ params }: UmbracoPageProps) {
  // WHY THE BODY IS INSIDE A BOUNDARY
  //
  // Not for streaming — the data it needs is cached. It works around a Next bug: calling
  // `notFound()` while the static shell is generated makes Next try to cache the 404 with
  // `revalidate: 0`, and a validator rejects that ("Invalid revalidate configuration provided:
  // 0 < 1"). Every 404 then becomes a 500 — in production only, while dev stays correct. Same
  // faulty check as vercel/next.js#74660, still present in 16.2.12.
  //
  // Reaching `notFound()` inside the boundary avoids the crash and renders the correct not-found
  // UI, but the response status is 200 rather than 404, because the shell is already committed by
  // then. A deliberate trade, worth revisiting when the bug is fixed: a soft 404 is bad for
  // crawlers, a hard 500 is worse for everyone.
  return (
    <Suspense fallback={<PageBodySkeleton />}>
      <PageBody params={params} />
    </Suspense>
  );
}

function PageBodySkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10"
    >
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-10 w-2/3" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}
