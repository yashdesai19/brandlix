"use client";

import { useActionState } from "react";
import { Alert, Button, Field, Input } from "@/components/admin/ui";
import { requestReset, type ResetRequestState } from "./actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState<ResetRequestState, FormData>(requestReset, null);
  if (state?.sent) {
    return <Alert tone="success">If that email belongs to an admin, a reset link is on its way. It works once and expires in an hour.</Alert>;
  }
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state?.error && <Alert tone="danger">{state.error}</Alert>}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required autoFocus />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Sending…" : "Email me a reset link"}</Button>
    </form>
  );
}
