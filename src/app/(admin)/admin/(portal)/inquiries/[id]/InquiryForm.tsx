"use client";

import { useActionState } from "react";
import { INQUIRY_STATUSES, type InquiryStatus } from "@/components/admin/status";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Alert, Field, Select, Textarea } from "@/components/admin/ui";
import { updateInquiry, type InquiryFormState } from "./actions";

export function InquiryForm({ id, status, notes }: { id: string; status: InquiryStatus; notes: string }) {
  const [state, action] = useActionState<InquiryFormState, FormData>(updateInquiry, null);
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="id" value={id} />
      {state?.error && <Alert tone="danger">{state.error}</Alert>}
      {state?.ok && <Alert tone="success">Saved.</Alert>}
      <Field label="Status" htmlFor="status">
        <Select id="status" name="status" defaultValue={status}>
          {INQUIRY_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </Field>
      <Field label="Internal notes" htmlFor="admin_notes" hint="Only admins see these.">
        <Textarea id="admin_notes" name="admin_notes" defaultValue={notes} maxLength={5000} placeholder="Call notes, next steps, quote sent…" />
      </Field>
      <SubmitButton pendingLabel="Saving…" className="justify-self-start">Save changes</SubmitButton>
    </form>
  );
}
