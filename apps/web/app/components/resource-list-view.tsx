import type { Audience } from "../lib/audience";
import { getResources } from "../lib/umbraco";
import { ResourceCardGrid } from "./resource-card";

// The body of a `resourceList` page: every resource in the CMS this audience may read, as cards.
//
// The listing asks the CMS for all resources rather than a picked set, which is what leaves
// room for filtering later — a filter narrows this result rather than the CMS having to
// curate a separate list per view. The count is rendered for the same reason: it is the
// thing a filter would change.
//
// Gated resources are excluded by Umbraco, not here, so the count is honest for this audience and
// no gated title can surface through a listing. Any search built on the same query inherits that.
export async function ResourceListView({ audience }: { audience: Audience }) {
  const resources = await getResources(audience);

  if (resources.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No resources have been published yet.
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <p className="text-muted-foreground text-sm">
        {resources.length} {resources.length === 1 ? "resource" : "resources"}
      </p>

      <ResourceCardGrid resources={resources} />
    </section>
  );
}
