import { Button } from "@repo/ui/components/button";
import { Skeleton } from "@repo/ui/components/skeleton";
import { UserIcon } from "lucide-react";
import Link from "next/link";
import { getCurrentMember } from "../lib/dal";
import { getSession } from "../lib/session";

// The member's name in the header, or a sign-in link.
//
// Split out of the layout deliberately: this is the one piece of chrome that depends on the
// session, and reading the session at the layout's top level would make every route's shell
// dynamic — no page anywhere in the app could be prerendered. Isolated here, it becomes a small
// streaming hole and the rest of the header stays cached.
//
// Not cached, and not a candidate for it: the member record comes from the CRM, and the demo's
// "edit members.json, reload, see the change" behaviour depends on reading it live.
export async function AccountNav() {
  // The SESSION decides whether they are signed in; the member record only supplies the name.
  //
  // Keying "Sign in" off a null member instead would offer that link to someone who is already
  // signed in whenever the CRM is unreachable, which is both the wrong label and a route back
  // into a sign-in flow they do not need. The portal handles a missing record itself, so this
  // is belt and braces on top of that.
  const [session, member] = await Promise.all([
    getSession(),
    getCurrentMember(),
  ]);

  if (!session) {
    return (
      <Button render={<Link href="/login" />} variant="outline">
        Sign in
      </Button>
    );
  }

  return (
    // Straight into the portal — signing out lives on that page.
    <Button render={<Link href="/portal" />} variant="ghost">
      <UserIcon data-icon="inline-start" />
      <span className="max-w-32 truncate">
        {member?.name ?? "Your membership"}
      </span>
    </Button>
  );
}

// Sized to match the button it replaces so the header does not jump as the session resolves.
export function AccountNavSkeleton() {
  return <Skeleton className="h-9 w-24 rounded-md" />;
}
