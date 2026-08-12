import { Skeleton } from "@repo/ui/components/skeleton";
import type { ReactNode } from "react";
import { getAudience } from "../lib/audience";
import { getNavigation } from "../lib/umbraco";
import { SiteFooterNav } from "./site-footer-nav";
import { SiteNav } from "./site-nav";

// The header and footer menus, each resolving the audience for itself.
//
// WHY THESE EXIST RATHER THAN THE LAYOUT FETCHING NAV DIRECTLY
//
// Gated sections are absent from the menu for visitors who may not read them, so the menu depends
// on the session — and reading the session is a request API. Awaiting it at the layout's top level
// makes EVERY route dynamic, including `/_not-found`, which has no boundary of its own and fails
// the production build outright ("Uncached data was accessed outside of <Suspense>").
//
// So the read happens here instead, behind a boundary, exactly as <AccountNav /> already does for
// the member record. The honest trade: a menu whose contents depend on who is asking cannot also
// be part of a static shell. It streams. Everything around it — and the whole of `children` —
// still prerenders.
//
// Both components call getAudience() and getNavigation() independently. Both are memoised per
// request, so that is one session read and one Delivery API call per render, not two.

export async function SiteNavigation({
  accountSlot,
}: {
  accountSlot: ReactNode;
}) {
  const audience = await getAudience();
  const nav = await getNavigation(audience);

  return <SiteNav accountSlot={accountSlot} nav={nav} />;
}

export async function SiteFooterNavigation({ year }: { year: number }) {
  const audience = await getAudience();
  const nav = await getNavigation(audience);

  return <SiteFooterNav links={nav} year={year} />;
}

// Sized to roughly match the real header so the page does not jump as the menu resolves.
export function SiteNavigationSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-16 w-full items-center justify-between border-border border-b px-6"
    >
      <Skeleton className="h-6 w-24" />
      <div className="hidden items-center gap-6 md:flex">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-14" />
      </div>
      <Skeleton className="h-9 w-24 rounded-md" />
    </div>
  );
}

export function SiteFooterNavigationSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-24 w-full items-center justify-between border-border border-t px-6"
    >
      <Skeleton className="h-5 w-20" />
      <Skeleton className="h-4 w-48" />
    </div>
  );
}
