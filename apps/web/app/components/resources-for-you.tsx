import { Skeleton } from "@repo/ui/components/skeleton";
import type { UmbracoResourceBlock } from "../lib/umbraco";
import { ResourceCardGrid } from "./resource-card";

// "Resources for you" — the personalised block.
//
// Renders whatever the CMS returned and nothing else: the heading, the intro and the resource
// set all vary by segment, so there is no branch here on whether the visitor is signed in. Which
// variant arrived was decided server-side by the D365Segment rule evaluating the signed member
// claims. That is the point of the architecture — the segment-to-content mapping, wording
// included, is authored in the CMS rather than encoded in the front end.
export function ResourcesForYou({ block }: { block: UmbracoResourceBlock }) {
  const heading = block.properties?.heading;
  const intro = block.properties?.intro;
  const resources = block.properties?.resources ?? [];

  if (resources.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        {heading ? (
          <h2 className="font-semibold text-xl tracking-tight">{heading}</h2>
        ) : null}
        {intro ? (
          <p className="text-muted-foreground text-sm">{intro}</p>
        ) : null}
      </div>

      <ResourceCardGrid resources={resources} />
    </section>
  );
}

// Shown while the block streams in. Mirrors the real block's shape — heading, intro, three
// cards — so the page does not reflow when the content arrives.
export function ResourcesForYouSkeleton() {
  return (
    <section aria-hidden="true" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {["a", "b", "c"].map((key) => (
          <Skeleton className="h-36 w-full rounded-xl" key={key} />
        ))}
      </div>
    </section>
  );
}
