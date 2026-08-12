"use client";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@repo/ui/components/breadcrumb";
import Link from "next/link";
import { Fragment } from "react";
import type { NavItem } from "../lib/umbraco";

// The trail is the page's ancestors in the CMS, so breadcrumbs cannot disagree with where
// the page actually sits. A client component because the registry's BreadcrumbLink resolves
// its `render` prop through Base UI's `useRender`.
export function PageBreadcrumbs({ trail }: { trail: NavItem[] }) {
  if (trail.length === 0) {
    return null;
  }

  const current = trail.at(-1);
  const ancestors = trail.slice(0, -1);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink>
        </BreadcrumbItem>

        {ancestors.map((node) => (
          <Fragment key={node.id}>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href={node.href} />}>
                {node.name}
              </BreadcrumbLink>
            </BreadcrumbItem>
          </Fragment>
        ))}

        {current ? (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{current.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </>
        ) : null}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
