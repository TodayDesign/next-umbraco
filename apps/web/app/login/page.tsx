import { Badge } from "@repo/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/card";
import { Skeleton } from "@repo/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/table";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getMembers } from "../lib/crm";
import { getSession } from "../lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Member sign in",
};

// Reads the session (to bounce an already-signed-in visitor) and the CRM (for the demo account
// list), so it sits behind a Suspense boundary. The redirect stays inside it rather than being
// hoisted: it must run before any of this subtree is emitted, which is exactly what the boundary
// guarantees.
async function LoginContent() {
  if (await getSession()) {
    redirect("/portal");
  }

  // Demo affordance: list the mock members so whoever is driving the demo can sign in as
  // any segment without memorising addresses. Obviously not something a real login shows.
  const members = await getMembers();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-6 py-16">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="font-semibold text-xl tracking-tight">
              Member sign in
            </h1>
          </CardTitle>
          <CardDescription>
            Every demo account uses the password{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
              password
            </code>
            {"."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>

      {members.length > 0 ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle>
              <h2 className="font-medium text-sm">Demo accounts</h2>
            </CardTitle>
            <CardDescription>
              Each one belongs to a different membership segment.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Segment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-mono text-xs">
                      {member.email}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{member.segment}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div
          aria-hidden="true"
          className="mx-auto flex w-full max-w-xl flex-col gap-6 px-6 py-16"
        >
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
