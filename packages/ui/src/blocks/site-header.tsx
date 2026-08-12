"use client";

import { useRender } from "@base-ui/react/use-render";
import { cn } from "@repo/ui/lib/utils";

type SiteHeaderLogoProps = useRender.ComponentProps<"a">;

/**
 * The logo link. Pass `render` to swap the `<a>` for a framework link, e.g.
 * `render={<Link href="/" />}` with `next/link`.
 */
function SiteHeaderLogo({ className, render, ...props }: SiteHeaderLogoProps) {
  return useRender({
    defaultTagName: "a",
    props: {
      className: cn(
        "flex shrink-0 items-center gap-2 rounded-lg font-semibold text-base outline-none transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      ),
      "data-slot": "site-header-logo",
      ...props,
    },
    render,
  });
}

type SiteHeaderProps = React.ComponentPropsWithRef<"header"> & {
  /** Logo content — text, an svg, or an image. */
  logo: React.ReactNode;
  /** Destination of the logo link. */
  logoHref?: string;
  /** Accessible name for the logo link when `logo` is not text. */
  logoLabel?: string;
  /** Element the logo link renders as, e.g. `<Link href="/" />`. */
  logoRender?: SiteHeaderLogoProps["render"];
  /** Navigation content, typically a `NavigationMenu`. */
  children?: React.ReactNode;
  /** Anything aligned to the right, e.g. actions, search, theme toggle. */
  rightSlot?: React.ReactNode;
};

function SiteHeader({
  children,
  className,
  logo,
  logoHref = "/",
  logoLabel,
  logoRender,
  rightSlot,
  ...props
}: SiteHeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-border border-b bg-background/80 backdrop-blur-sm",
        className
      )}
      data-slot="site-header"
      {...props}
    >
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-4 px-4">
        <SiteHeaderLogo
          aria-label={logoLabel}
          href={logoHref}
          render={logoRender}
        >
          {logo}
        </SiteHeaderLogo>
        {children ? (
          <nav
            aria-label="Main"
            className="hidden min-w-0 flex-1 md:flex"
            data-slot="site-header-nav"
          >
            {children}
          </nav>
        ) : null}
        {rightSlot ? (
          <div
            className="ms-auto flex shrink-0 items-center gap-2"
            data-slot="site-header-actions"
          >
            {rightSlot}
          </div>
        ) : null}
      </div>
    </header>
  );
}

export { SiteHeader, SiteHeaderLogo };
