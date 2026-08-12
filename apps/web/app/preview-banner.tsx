import { Button } from "@repo/ui/components/button";
import { EyeIcon } from "lucide-react";
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";

async function exitPreview() {
  "use server";
  const draft = await draftMode();
  draft.disable();
  redirect("/");
}

// Shown on every page while Draft Mode is active so editors know they are viewing
// unpublished content, with a way to leave preview.
//
// Not built on the Alert component: this is chrome pinned above the header, not a callout
// in the page flow, so it sits outside the design system's content rhythm on purpose. It
// does use the theme tokens, so it inverts correctly in dark mode.
export async function PreviewBanner() {
  const { isEnabled } = await draftMode();
  if (!isEnabled) {
    return null;
  }

  return (
    <aside
      className="flex flex-wrap items-center justify-center gap-3 bg-foreground px-4 py-2 font-medium text-background text-sm"
      role="status"
    >
      <EyeIcon className="size-4 shrink-0" />
      <span>Draft Mode is on — you are viewing unpublished content.</span>
      <form action={exitPreview}>
        <Button
          className="border-background/30 bg-transparent text-background hover:bg-background/15 hover:text-background"
          size="sm"
          type="submit"
          variant="outline"
        >
          Exit preview
        </Button>
      </form>
    </aside>
  );
}
