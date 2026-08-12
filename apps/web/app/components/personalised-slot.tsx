import type { ReactNode } from "react";
import { Suspense } from "react";
import {
  CONTENT_TYPE,
  getResourceBlock,
  type UmbracoBlockRef,
  type UmbracoResourceBlock,
} from "../lib/umbraco";
import { ResourcesForYou, ResourcesForYouSkeleton } from "./resources-for-you";

// A reference to a segment-varying node, rendered as its own streaming hole.
//
// This is the seam the caching story rests on. A page's cached document carries only a REFERENCE
// to a block — a guid, identical for every visitor. Resolving that reference is what needs
// visitor and member context, so it happens here, inside a Suspense boundary, leaving the page
// around it cacheable.
//
// The discriminator is deliberately "does this doctype vary by segment", not "is this a
// reference". Plenty of properties are references — a block's own `resources` picker among them —
// and those are expanded inline in the cached fetch, which is strictly cheaper than deferring
// each to its own request. Only segment-varying nodes earn a hole.

interface BlockRenderer {
  Component: (props: { block: UmbracoResourceBlock }) => ReactNode;
  Fallback: () => ReactNode;
}

// A registry rather than a conditional, so adding a block type is a doctype, a renderer and one
// entry here — no change to callers. Typed against the one block shape that exists; a second
// shape is the moment to widen this to a union, not before.
const RENDERERS: Record<string, BlockRenderer> = {
  [CONTENT_TYPE.resourcesForYou]: {
    Component: ResourcesForYou,
    Fallback: ResourcesForYouSkeleton,
  },
};

async function SlotContent({
  Component,
  id,
  segment,
}: {
  Component: BlockRenderer["Component"];
  id: string;
  segment?: string;
}) {
  const block = await getResourceBlock(id, segment);

  if (!block) {
    // A block that has been unpublished or deleted should cost the page its block, not the
    // whole render.
    return null;
  }

  return <Component block={block} />;
}

/**
 * Renders the block a page references, if any.
 *
 * `segment` is only ever set in preview, where an editor is explicitly asking to see one
 * audience's variant; on a public request the CMS resolves the audience itself.
 */
export function PersonalisedSlot({
  reference,
  segment,
}: {
  reference: UmbracoBlockRef | undefined;
  segment?: string;
}) {
  const renderer = reference ? RENDERERS[reference.contentType] : undefined;

  // No block referenced, or one whose type the front end has no renderer for. Rendering nothing
  // beats throwing on a content-authoring mistake.
  if (!(reference && renderer)) {
    return null;
  }

  return (
    <Suspense fallback={<renderer.Fallback />}>
      <SlotContent
        Component={renderer.Component}
        id={reference.id}
        segment={segment}
      />
    </Suspense>
  );
}
