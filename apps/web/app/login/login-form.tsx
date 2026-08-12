"use client";

import { Button } from "@repo/ui/components/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Spinner } from "@repo/ui/components/spinner";
import { useActionState } from "react";
import { login } from "../actions/auth";
import type { LoginState } from "../lib/auth-state";

const INITIAL_STATE: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, INITIAL_STATE);
  const invalid = Boolean(state.error);

  return (
    <form action={formAction}>
      <FieldGroup>
        <Field data-invalid={invalid || undefined}>
          <FieldLabel htmlFor="email">Email address</FieldLabel>
          <Input
            aria-invalid={invalid || undefined}
            autoComplete="email"
            id="email"
            name="email"
            required
            type="email"
          />
        </Field>

        <Field data-invalid={invalid || undefined}>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            aria-invalid={invalid || undefined}
            autoComplete="current-password"
            id="password"
            name="password"
            required
            type="password"
          />
        </Field>

        {/* One message for both unknown-member and wrong-password, so the form cannot be
            used to enumerate who holds membership — see actions/auth.ts. */}
        <FieldError>{state.error}</FieldError>

        <Button disabled={pending} size="lg" type="submit">
          {pending ? <Spinner /> : null}
          {pending ? "Signing in" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  );
}
