import { Badge } from "@repo/ui/components/badge";
import { Separator } from "@repo/ui/components/separator";
import type { Audience } from "../lib/audience";
import { CONTENT_TYPE, getTrail, type UmbracoContent } from "../lib/umbraco";
import { PageBreadcrumbs } from "./page-breadcrumbs";
import { PersonalisedSlot } from "./personalised-slot";
import { ResourceListView } from "./resource-list-view";

// Umbraco's rich text arrives as a markup string, so there is no per-element component to
// style. These descendant utilities give the CMS's own tags the design system's rhythm and
// tokens without pulling in a typography plugin.
const RICH_TEXT_CLASS = [
  "flex flex-col gap-4 text-base/7",
  "[&_h2]:mt-2 [&_h2]:font-semibold [&_h2]:text-xl [&_h2]:tracking-tight",
  "[&_h3]:mt-1 [&_h3]:font-semibold [&_h3]:text-lg",
  "[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4",
  "[&_ul]:list-disc [&_ol]:list-decimal [&_:is(ul,ol)]:flex [&_:is(ul,ol)]:flex-col [&_:is(ul,ol)]:gap-1.5 [&_:is(ul,ol)]:ps-6",
  "[&_blockquote]:border-border [&_blockquote]:border-s-2 [&_blockquote]:ps-4 [&_blockquote]:text-muted-foreground",
  "[&_img]:rounded-xl",
].join(" ");

// Shared renderer for an Umbraco content item — used by both the published route and the
// draft preview route so they stay visually identical.
//
// The document type decides the body: a `resourceList` renders the resource listing, and
// everything else renders its own rich text plus whatever block it references.
//
// Note what this component does NOT do: ask who the member is. The block's wording varies by
// segment in the CMS, so there is nothing here to branch on — and keeping the member lookup out
// of the page body is what lets the page render without waiting on the session.
export async function ContentView({
  audience,
  data,
  segment,
}: {
  /** Whose view of the tree to render — gated ancestors and resources follow from it. */
  audience: Audience;
  data: UmbracoContent;
  /** Preview only — the segment variant an editor asked to see. */
  segment?: string;
}) {
  const blockRef = data.properties?.resourceBlock?.[0];
  const markup = data.properties?.content?.markup;
  // Only the `resource` content type has these; elsewhere they are undefined.
  const category = data.properties?.category;
  const summary = data.properties?.summary;
  const isListing = data.contentType === CONTENT_TYPE.resourceList;

  // Breadcrumbs come from the CMS's own tree, so they cannot drift from the content. Audience
  // matters here too: an ancestor this visitor may not read is filtered out by Umbraco, so the
  // trail never names a page the visitor cannot open.
  const trail = await getTrail(audience, data.route?.path ?? "", data.name);

  return (
    <article className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10">
      <header className="flex flex-col items-start gap-3">
        <PageBreadcrumbs trail={trail} />
        {category ? <Badge variant="secondary">{category}</Badge> : null}
        <h1 className="font-semibold text-3xl tracking-tight sm:text-4xl">
          {data.name}
        </h1>
        {summary ? (
          <p className="max-w-2xl text-lg text-muted-foreground">{summary}</p>
        ) : null}
      </header>

      {markup ? (
        <div
          className={RICH_TEXT_CLASS}
          // biome-ignore lint/security/noDangerouslySetInnerHtml: rich text authored in the CMS
          dangerouslySetInnerHTML={{ __html: markup }}
        />
      ) : null}

      {isListing ? (
        <ResourceListView audience={audience} />
      ) : (
        <>
          {blockRef ? <Separator /> : null}
          <PersonalisedSlot reference={blockRef} segment={segment} />
        </>
      )}
    </article>
  );
}
