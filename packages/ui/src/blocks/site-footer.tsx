"use client";

import { useRender } from "@base-ui/react/use-render";
import { cn } from "@repo/ui/lib/utils";

type SiteFooterLogoProps = useRender.ComponentProps<"a">;

/**
 * The logo link. Pass `render` to swap the `<a>` for a framework link, e.g.
 * `render={<Link href="/" />}` with `next/link`.
 */
function SiteFooterLogo({ className, render, ...props }: SiteFooterLogoProps) {
  return useRender({
    defaultTagName: "a",
    props: {
      className: cn(
        "flex shrink-0 items-center gap-2 rounded-lg font-semibold text-base outline-none transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      ),
      "data-slot": "site-footer-logo",
      ...props,
    },
    render,
  });
}

type SiteFooterProps = React.ComponentPropsWithRef<"footer"> & {
  /** Logo content — text, an svg, or an image. */
  logo?: React.ReactNode;
  /** Destination of the logo link. */
  logoHref?: string;
  /** Accessible name for the logo link when `logo` is not text. */
  logoLabel?: string;
  /** Element the logo link renders as, e.g. `<Link href="/" />`. */
  logoRender?: SiteFooterLogoProps["render"];
  /** Footer navigation, typically link columns or an inline link list. */
  children?: React.ReactNode;
  /** Anything aligned to the right, e.g. social links or a theme toggle. */
  rightSlot?: React.ReactNode;
  /** Bottom-row legal text. */
  copyright?: React.ReactNode;
};

function SiteFooter({
  children,
  className,
  copyright,
  logo,
  logoHref = "/",
  logoLabel,
  logoRender,
  rightSlot,
  ...props
}: SiteFooterProps) {
  return (
    <footer
      className={cn("w-full border-border border-t bg-background", className)}
      data-slot="site-footer"
      {...props}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-10">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          {logo ? (
            <SiteFooterLogo
              aria-label={logoLabel}
              href={logoHref}
              render={logoRender}
            >
              {logo}
            </SiteFooterLogo>
          ) : null}
          {children ? (
            <nav
              aria-label="Footer"
              className="flex min-w-0 flex-1 flex-wrap gap-8 sm:justify-end"
              data-slot="site-footer-nav"
            >
              {children}
            </nav>
          ) : null}
        </div>
        {copyright || rightSlot ? (
          <div className="flex flex-col-reverse gap-4 border-border border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
            {copyright ? (
              <p
                className="text-muted-foreground text-sm"
                data-slot="site-footer-copyright"
              >
                {copyright}
              </p>
            ) : null}
            {rightSlot ? (
              <div
                className="flex shrink-0 items-center gap-2 sm:ms-auto"
                data-slot="site-footer-actions"
              >
                {rightSlot}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </footer>
  );
}

export { SiteFooter, SiteFooterLogo };
