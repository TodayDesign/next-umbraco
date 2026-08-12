import { Badge } from "@repo/ui/components/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/card";
import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";
import type { UmbracoResource } from "../lib/umbraco";

// One resource, as a card. Shared by the personalised "Resources for you" block and the
// Resources listing page so the two never drift apart visually.
export function ResourceCard({ resource }: { resource: UmbracoResource }) {
  const href = resource.route?.path;
  const category = resource.properties?.category;
  const summary = resource.properties?.summary;

  return (
    <Card className="relative h-full w-full transition hover:ring-foreground/25">
      <CardHeader>
        {category ? (
          <Badge className="mb-1" variant="secondary">
            {category}
          </Badge>
        ) : null}

        <CardTitle>
          <h3>
            {href ? (
              // The pseudo-element overlay makes the whole card clickable while keeping
              // one tab stop and the accessible name on the heading.
              <Link
                className="group/resource inline-flex items-start gap-1.5 after:absolute after:inset-0 after:content-['']"
                href={href}
              >
                {resource.name}
                <ArrowUpRightIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover/resource:translate-x-0.5 group-hover/resource:-translate-y-0.5" />
              </Link>
            ) : (
              resource.name
            )}
          </h3>
        </CardTitle>

        {summary ? <CardDescription>{summary}</CardDescription> : null}
      </CardHeader>
    </Card>
  );
}

// The card grid both callers use.
export function ResourceCardGrid({
  resources,
}: {
  resources: UmbracoResource[];
}) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {resources.map((resource) => (
        <li className="flex" key={resource.id}>
          <ResourceCard resource={resource} />
        </li>
      ))}
    </ul>
  );
}
