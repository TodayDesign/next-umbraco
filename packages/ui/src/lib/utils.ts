import { type ClassValue, clsx } from "clsx";
import { isValidElement, type ReactNode } from "react";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [], // Add custom font sizes here if needed, e.g. 'heading-desktop'
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Resolves Base UI's `nativeButton` prop from a `render` prop.
 *
 * Base UI's button-like parts have to be told whether the element they render is a real
 * `<button>`: getting it wrong logs a console error and attaches the wrong ARIA. Answering
 * that per call site is easy to forget, so this infers it in three steps.
 *
 * 1. An explicit intrinsic tag settles it — `<button>` is native, `<a>`/`<div>` are not.
 * 2. Otherwise, an `href` means an anchor. This is what catches `render={<Link />}` and any
 *    other link component, whose element type is a component reference rather than a tag.
 * 3. Otherwise keep the part's own default. A `render={<Button />}` lands here, which is
 *    right: the design system's Button renders a `<button>`, matching the default of every
 *    part that takes a trigger.
 *
 * A call site with a case this cannot see — a render function, or a custom component that
 * renders neither — passes `nativeButton` explicitly, which always wins.
 *
 * @param render The component's `render` prop.
 * @param fallback The part's own default tag: `true` for Button, Dialog.Close and the
 *   various triggers, `false` for Menu.Item.
 */
export function resolveNativeButton(
  render: ReactNode | ((...args: never[]) => ReactNode) | undefined,
  fallback: boolean
): boolean {
  if (!isValidElement(render)) {
    // Either no override, or a render *function*, whose output cannot be inspected here.
    return fallback;
  }

  if (typeof render.type === "string") {
    return render.type === "button";
  }

  if ((render.props as { href?: unknown } | null)?.href !== undefined) {
    return false;
  }

  return fallback;
}
