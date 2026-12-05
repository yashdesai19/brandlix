"use client";

import { useActionState } from "react";
import { Alert, Button, Field, Input } from "@/components/admin/ui";
import { PASSWORD_HINT } from "@/lib/admin/password";
import { setNewPassword, type NewPasswordState } from "./actions";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<NewPasswordState, FormData>(setNewPassword, null);
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state?.error && <Alert tone="danger">{state.error}</Alert>}
      <Field label="New password" htmlFor="password" hint={PASSWORD_HINT}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required autoFocus />
      </Field>
      <Field label="Repeat new password" htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : "Save password"}</Button>
    </form>
  );
}
