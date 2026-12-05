"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Alert, Field, Input } from "@/components/admin/ui";
import { PASSWORD_HINT } from "@/lib/admin/password";
import { changePassword, updateName, type SettingsState } from "./actions";

function Feedback({ state }: { state: SettingsState }) {
  if (state?.error) return <Alert tone="danger">{state.error}</Alert>;
  if (state?.ok) return <Alert tone="success">{state.ok}</Alert>;
  return null;
}

export function NameForm({ name }: { name: string }) {
  const [state, action] = useActionState<SettingsState, FormData>(updateName, null);
  return (
    <form action={action} className="grid gap-4">
      <Feedback state={state} />
      <Field label="Your name" htmlFor="full_name" hint="Shown in the activity history.">
        <Input id="full_name" name="full_name" defaultValue={name} maxLength={120} required autoComplete="name" />
      </Field>
      <SubmitButton pendingLabel="Saving…" className="justify-self-start">Save name</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState<SettingsState, FormData>(changePassword, null);
  return (
    <form action={action} className="grid gap-4" key={state?.ok ?? "form"}>
      <Feedback state={state} />
      <Field label="Current password" htmlFor="current">
        <Input id="current" name="current" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="New password" htmlFor="password" hint={PASSWORD_HINT}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Repeat new password" htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton pendingLabel="Changing…" className="justify-self-start">Change password</SubmitButton>
    </form>
  );
}
