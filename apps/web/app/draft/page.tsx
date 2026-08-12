import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentView } from "../components/content-view";
import { ResourcesForYou } from "../components/resources-for-you";
import { ANONYMOUS } from "../lib/audience";
import { CONTENT_TYPE, getContentById, getResourceBlock } from "../lib/umbraco";

// Renders draft content by GUID. Reached only from /api/preview after Draft Mode is enabled,
// which is what makes the fetches below request the unpublished version from Umbraco.
//
// Two shapes arrive here, because the back office's Preview button sends whichever node the
// editor is on:
//
//   a page  -> render it, forwarding `segment` so the block it references shows that variant
//   a block -> render the block on its own
//
// The second case is the common one: per-segment variants live on blocks rather than pages, so an
// editor authoring a variant is sitting on the block when they hit Preview.
// Everything below reads request data — `searchParams`, Draft Mode, the draft content itself — so
// it all lives inside the Suspense boundary in the default export. Preview is inherently
// per-request; the boundary is what keeps that from being reported as a route-wide stall.
async function DraftContent({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; culture?: string; segment?: string }>;
}) {
  const { id, culture, segment } = await searchParams;
  if (!id) {
    notFound();
  }

  const data = await getContentById(id, culture, segment);
  if (!data) {
    notFound();
  }

  if (data.contentType === CONTENT_TYPE.resourcesForYou) {
    // Re-fetched through getResourceBlock rather than reusing `data`: that call expands the
    // resources picker, without which the cards would have no summary or category.
    const block = await getResourceBlock(id, segment);

    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10">
        <header className="flex flex-col gap-1">
          <p className="text-muted-foreground text-sm">Block preview</p>
          <h1 className="font-semibold text-2xl tracking-tight">{data.name}</h1>
        </header>

        {block ? (
          <ResourcesForYou block={block} />
        ) : (
          <p className="text-muted-foreground text-sm">
            This block has no resources for the selected segment.
          </p>
        )}
      </div>
    );
  }

  // Preview runs as the editor, not as an audience: the point is to see the page being authored,
  // including one inside a gated section. Draft Mode is already behind the shared preview secret
  // (api/preview/route.ts), so this widens nothing a back-office user could not already see. The
  // breadcrumb trail it drives is the only audience-sensitive part.
  return <ContentView audience={ANONYMOUS} data={data} segment={segment} />;
}

export default function DraftPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; culture?: string; segment?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <p className="mx-auto w-full max-w-5xl px-6 py-10 text-muted-foreground text-sm">
          Loading preview…
        </p>
      }
    >
      <DraftContent searchParams={searchParams} />
    </Suspense>
  );
}
