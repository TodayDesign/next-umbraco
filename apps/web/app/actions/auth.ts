"use server";

import { redirect } from "next/navigation";
import type { LoginState } from "../lib/auth-state";
import { getMemberByEmail } from "../lib/crm";
import { createSession, destroySession } from "../lib/session";

// Demo credential check. Authentication is against the CRM: the member must exist in D365,
// and the password is the same for every account. A real build would use an email magic
// link or Entra — this stands in for that without pretending to be it.
const DEMO_PASSWORD = "password";

export async function login(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email) {
    return { error: "Enter your email address." };
  }

  const member = await getMemberByEmail(email);

  // One message for both "no such member" and "wrong password", so the form cannot be
  // used to enumerate who holds membership.
  if (!member || password !== DEMO_PASSWORD) {
    return { error: "We could not match those details." };
  }

  await createSession(member.id);
  redirect("/portal");
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/");
}
