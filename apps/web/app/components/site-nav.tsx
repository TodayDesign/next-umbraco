"use client";

import { SiteHeader } from "@repo/ui/blocks/site-header";
import { Button } from "@repo/ui/components/button";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  navigationMenuTriggerStyle,
} from "@repo/ui/components/navigation-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@repo/ui/components/sheet";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { NavItem } from "../lib/umbraco";

// The menu is the pages directly below Home, read from the CMS (see lib/umbraco.ts). One
// level deep: no dropdowns, no submenus. A client component because the mobile Sheet is
// interactive and the active item is derived from the current pathname.

// True for the page itself and for anything beneath it, so a section stays highlighted
// while you are inside it.
function isWithin(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function DesktopNav({ nav, pathname }: { nav: NavItem[]; pathname: string }) {
  return (
    <NavigationMenu>
      <NavigationMenuList>
        {nav.map((item) => (
          <NavigationMenuItem key={item.id}>
            <NavigationMenuLink
              active={isWithin(pathname, item.href)}
              className={navigationMenuTriggerStyle()}
              render={<Link href={item.href} />}
            >
              {item.name}
            </NavigationMenuLink>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}

function MobileNav({ nav, pathname }: { nav: NavItem[]; pathname: string }) {
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button aria-label="Open menu" size="icon" variant="ghost">
            <MenuIcon />
          </Button>
        }
      />
      <SheetContent className="overflow-y-auto" side="right">
        <SheetHeader>
          <SheetTitle>Menu</SheetTitle>
        </SheetHeader>

        <nav aria-label="Main" className="flex flex-col gap-1 px-4 pb-6">
          {nav.map((item) => (
            // SheetClose so following a link also dismisses the sheet.
            <SheetClose
              data-active={isWithin(pathname, item.href) || undefined}
              key={item.id}
              render={
                <Link
                  className="rounded-lg px-2 py-2 font-medium text-sm hover:bg-muted data-active:bg-muted"
                  href={item.href}
                />
              }
            >
              {item.name}
            </SheetClose>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

export function SiteNav({
  accountSlot,
  nav,
}: {
  /**
   * The account area, passed in rather than derived here. A server component wrapped in
   * `<Suspense>` by the layout, so the session it depends on cannot hold up the rest of the
   * header — this component is a client component and could not await it anyway.
   */
  accountSlot: ReactNode;
  nav: NavItem[];
}) {
  const pathname = usePathname();

  return (
    <SiteHeader
      logo={
        <>
          <span
            aria-hidden="true"
            className="grid size-7 place-items-center rounded-md bg-primary font-bold text-[0.7rem] text-primary-foreground"
          >
            AB
          </span>
          ABCDE
        </>
      }
      logoHref="/"
      logoLabel="ABCDE — home"
      logoRender={<Link href="/" />}
      rightSlot={
        <>
          {accountSlot}
          <div className="md:hidden">
            <MobileNav nav={nav} pathname={pathname} />
          </div>
        </>
      }
    >
      <DesktopNav nav={nav} pathname={pathname} />
    </SiteHeader>
  );
}
