import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Button } from "@repo/ui/components/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/card";
import { Skeleton } from "@repo/ui/components/skeleton";
import { LogOutIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { logout } from "../actions/auth";
import { getSegments } from "../lib/crm";
import { getCurrentMember } from "../lib/dal";
import { getSession } from "../lib/session";

export const metadata: Metadata = {
  title: "Your membership",
};

const DATE_FORMAT = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const WHITESPACE = /\s+/;

// First letters of the first two names, for the avatar fallback.
function initialsOf(name: string): string {
  return name
    .split(WHITESPACE)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

// The member's own record is deliberately NOT cached.
//
// It is CRM data about one person, so caching it server-side would mean holding member records in
// a shared cache to save a call to a local mock — and it would break the demo behaviour the README
// sells: edit `segment` in members.json, reload, see it take effect. The segment catalogue beside
// it is not member-specific and is cached normally.
//
// The whole body sits behind a Suspense boundary in the page below, so reading the session here
// costs a streaming hole rather than a dynamic route.
async function MembershipDetails() {
  // Two different "no member" cases, and conflating them is a redirect loop.
  //
  // `getCurrentMember()` returns null both when nobody is signed in AND when the CRM cannot be
  // reached (lib/crm.ts deliberately swallows the error so an outage degrades rather than 500s).
  // Redirecting on null would therefore send a visitor holding a valid session to /login, which
  // sees the same session, sends them back to /portal, and so on until the browser gives up.
  //
  // So the session is the thing that decides whether to redirect; the member record only decides
  // what to render.
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  const member = await getCurrentMember();

  if (!member) {
    return <MembershipUnavailable />;
  }

  const segments = await getSegments();
  const segment = segments.find((entry) => entry.code === member.segment);

  const details = [
    { label: "Membership number", value: member.id },
    { label: "Email", value: member.email },
    { label: "Location", value: member.location },
    { label: "Location category", value: member.locationCategory },
    {
      label: "Registered",
      value: DATE_FORMAT.format(new Date(member.dateOfRegistration)),
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar className="size-12">
            <AvatarFallback>{initialsOf(member.name)}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col gap-1">
            <h1 className="font-semibold text-2xl tracking-tight">
              {member.name}
            </h1>
            {segment ? (
              <p className="text-muted-foreground text-sm">
                {segment.description}
              </p>
            ) : null}
          </div>
        </div>

        {/* Signing out lives here, not in the header — the header links straight into the portal. */}
        <form action={logout}>
          <Button type="submit" variant="outline">
            <LogOutIcon data-icon="inline-start" />
            Sign out
          </Button>
        </form>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="font-medium text-sm">Membership details</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {details.map((detail) => (
              <div className="flex flex-col gap-0.5" key={detail.label}>
                <dt className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
                  {detail.label}
                </dt>
                <dd>{detail.value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Signed in, but the CRM had nothing for this member — it is unreachable, or the record has been
 * removed.
 *
 * Deliberately a rendered state rather than a redirect: there is nowhere useful to send someone
 * whose session is valid. Sign out is the escape hatch, and it is the reason this is recoverable —
 * it clears the session, so /login stops bouncing them here and they can sign in again.
 */
function MembershipUnavailable() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="font-semibold text-2xl tracking-tight">
          Your membership details are unavailable
        </h1>
        <p className="text-muted-foreground text-sm">
          You are signed in, but we could not load your record from the
          membership system. This is usually temporary — try again shortly.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button render={<Link href="/portal" />} variant="outline">
          Try again
        </Button>
        <form action={logout}>
          <Button type="submit" variant="ghost">
            <LogOutIcon data-icon="inline-start" />
            Sign out
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function PortalPage() {
  return (
    <Suspense fallback={<MembershipDetailsSkeleton />}>
      <MembershipDetails />
    </Suspense>
  );
}

function MembershipDetailsSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-12"
    >
      <div className="flex items-center gap-4">
        <Skeleton className="size-12 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}
