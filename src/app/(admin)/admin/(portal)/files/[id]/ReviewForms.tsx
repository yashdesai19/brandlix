"use client";

import { useActionState, useState } from "react";
import { FormError, FormField, formHelpers } from "@/components/admin/form";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Alert, Input, Select, Textarea } from "@/components/admin/ui";
import { KINDS } from "@/lib/admin/file-types";
import type { FormState } from "@/lib/admin/forms";
import { reviewVersion, updateAsset } from "../actions";

const DONE: Record<string, string> = {
  approved: "Approved.",
  revision_required: "Revision requested.",
  pending_review: "Sent back to review.",
};

export function ReviewForm({ versionId, version, hasTask }: { versionId: string; version: number; hasTask: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(reviewVersion, null);
  const { value, error, formKey } = formHelpers(state, { feedback: "" });
  const [decision, setDecision] = useState<"approved" | "revision_required">("approved");
  const reviewed = state?.values?.reviewed && !state.error ? String(state.values.reviewed) : null;

  return (
    <form key={formKey} action={action} className="grid gap-4 p-5">
      <input type="hidden" name="version_id" value={versionId} />
      <FormError state={state} />
      {reviewed && <Alert tone="success">{DONE[reviewed]}{state?.values?.taskUpdated === "yes" ? " The task is now marked Revision Required." : ""}</Alert>}
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-[13px] font-semibold">Decision for v{version}</legend>
        {(["approved", "revision_required"] as const).map((d) => (
          <label key={d} className="flex items-center gap-2 text-sm">
            <input type="radio" name="status" value={d} checked={decision === d} onChange={() => setDecision(d)} className="size-4 accent-[#161513]" />
            {d === "approved" ? "Approve this design" : "Request a revision"}
          </label>
        ))}
      </fieldset>
      <FormField name="feedback" label={decision === "revision_required" ? "What needs to change" : "Feedback (optional)"} error={error("feedback")}>
        <Textarea id="feedback" name="feedback" defaultValue={value("feedback")} maxLength={5000} className="min-h-24" />
      </FormField>
      {hasTask && decision === "revision_required" && (
        <label className="flex items-start gap-2 text-sm text-muted">
          <input type="checkbox" name="update_task" value="yes" defaultChecked className="mt-0.5 size-4" />
          Also mark the linked task Revision Required, with this feedback
        </label>
      )}
      <SubmitButton variant={decision === "approved" ? "signal" : "danger"} pendingLabel="Saving…" className="justify-self-start">
        {decision === "approved" ? "Approve" : "Request revision"}
      </SubmitButton>
    </form>
  );
}

export function AssetForm({ id, title, kind, taskId, tasks }: { id: string; title: string; kind: string; taskId: string; tasks: { id: string; title: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(updateAsset, null);
  const { value, error, formKey } = formHelpers(state, { title, kind, task_id: taskId });
  return (
    <form key={formKey} action={action} className="grid gap-4 p-5">
      <input type="hidden" name="id" value={id} />
      <FormError state={state} />
      {state?.values?.saved === "yes" && !state.error && <Alert tone="success">Saved.</Alert>}
      <FormField name="title" label="Title" error={error("title")}>
        <Input id="title" name="title" defaultValue={value("title")} maxLength={200} required />
      </FormField>
      <FormField name="kind" label="Type" error={error("kind")}>
        <Select id="kind" name="kind" defaultValue={value("kind")}>
          {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </Select>
      </FormField>
      <FormField name="task_id" label="Task" error={error("task_id")}>
        <Select id="task_id" name="task_id" defaultValue={value("task_id")}>
          <option value="">Whole project</option>
          {tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </Select>
      </FormField>
      <SubmitButton variant="outline" size="sm" pendingLabel="Saving…" className="justify-self-start">Save details</SubmitButton>
    </form>
  );
}
