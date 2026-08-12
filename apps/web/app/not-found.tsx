import { Button } from "@repo/ui/components/button";
import { FileQuestionIcon } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-6 py-24 text-center">
      <FileQuestionIcon
        aria-hidden="true"
        className="size-8 text-muted-foreground"
      />
      <h1 className="font-semibold text-2xl tracking-tight">Page not found</h1>
      <p className="text-muted-foreground text-sm">
        This page is not published in Umbraco, or its route has changed.
      </p>
      {/* nativeButton={false}: the render target is an <a>, not a <button>. */}
      <Button nativeButton={false} render={<Link href="/" />} variant="outline">
        Back to home
      </Button>
    </div>
  );
}
