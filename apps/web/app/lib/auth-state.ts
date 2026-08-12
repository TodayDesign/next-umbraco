// Shape returned by the login Server Action to useActionState. Kept out of
// actions/auth.ts because a "use server" module should export only async functions.
export interface LoginState {
  error?: string;
}
