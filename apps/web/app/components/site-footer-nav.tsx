"use client";

import { SiteFooter } from "@repo/ui/blocks/site-footer";
import Link from "next/link";
import type { NavItem } from "../lib/umbraco";

// Driven by the same one-level menu as the header (see lib/umbraco.ts), rendered as an
// inline link list. A client component only because the site-footer block renders its logo
// through Base UI's `useRender`.
export function SiteFooterNav({
  links,
  year,
}: {
  links: NavItem[];
  year: number;
}) {
  return (
    <SiteFooter
      copyright={`© ${year} ABCDE. Demo site.`}
      logo="ABCDE"
      logoLabel="ABCDE — home"
      logoRender={<Link href="/" />}
    >
      <ul className="flex flex-wrap gap-x-6 gap-y-2">
        {links.map((link) => (
          <li key={link.id}>
            <Link
              className="text-muted-foreground text-sm hover:text-foreground"
              href={link.href}
            >
              {link.name}
            </Link>
          </li>
        ))}
      </ul>
    </SiteFooter>
  );
}
