"use client";

import { useActionState } from "react";
import { FormError, FormField, formHelpers } from "@/components/admin/form";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Alert, Textarea } from "@/components/admin/ui";
import type { FormState } from "@/lib/admin/forms";
import { saveMeetingNotes } from "../actions";

export function NotesForm({ id, notes, followUps }: { id: string; notes: string; followUps: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveMeetingNotes, null);
  const { value, error, formKey } = formHelpers(state, { notes, follow_ups: followUps });
  return (
    <form key={formKey} action={action} className="grid gap-4 p-5">
      <input type="hidden" name="id" value={id} />
      <FormError state={state} />
      {state?.values?.saved === "yes" && !state.error && <Alert tone="success">Notes saved.</Alert>}
      <FormField name="notes" label="Meeting notes" error={error("notes")}>
        <Textarea id="notes" name="notes" defaultValue={value("notes")} maxLength={5000} placeholder="What was discussed and decided" />
      </FormField>
      <FormField name="follow_ups" label="Follow-up actions" error={error("follow_ups")}>
        <Textarea id="follow_ups" name="follow_ups" defaultValue={value("follow_ups")} maxLength={5000} placeholder="Who does what, by when" />
      </FormField>
      <SubmitButton pendingLabel="Saving…" className="justify-self-start">Save notes</SubmitButton>
    </form>
  );
}
