"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, FormField, formHelpers } from "@/components/admin/form";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { buttonStyles, Card, Input, Select, Textarea } from "@/components/admin/ui";
import type { FormState } from "@/lib/admin/forms";
import { saveDailyReport } from "./actions";

export interface DailyReportValues { id?: string; report_date: string; staff_id: string; project_id: string; completed_work: string; hours: string; pending_work: string; notes: string }

export function DailyReportForm({ initial, people, projects }: {
  initial: DailyReportValues;
  people: { id: string; full_name: string; status: string }[];
  projects: { id: string; code: string; name: string }[];
}) {
  const [state, action] = useActionState<FormState, FormData>(saveDailyReport, null);
  const { value, error, formKey } = formHelpers(state, { ...initial });
  return (
    <form key={formKey} action={action} className="grid gap-6" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormError state={state} />
      <Card className="grid gap-5 p-5 md:grid-cols-3">
        <FormField name="report_date" label="Date" error={error("report_date")}>
          <Input id="report_date" name="report_date" type="date" defaultValue={value("report_date")} />
        </FormField>
        <FormField name="staff_id" label="Person" error={error("staff_id")}>
          <Select id="staff_id" name="staff_id" defaultValue={value("staff_id")}>
            <option value="">Choose…</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.full_name}{p.status === "inactive" ? " (inactive)" : ""}</option>)}
          </Select>
        </FormField>
        <FormField name="hours" label="Hours worked" hint="Optional" error={error("hours")}>
          <Input id="hours" name="hours" inputMode="decimal" defaultValue={value("hours")} placeholder="e.g. 6.5" />
        </FormField>
        <FormField name="project_id" label="Project" hint="Optional" error={error("project_id")} className="md:col-span-3">
          <Select id="project_id" name="project_id" defaultValue={value("project_id")}>
            <option value="">No specific project</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
          </Select>
        </FormField>
        <FormField name="completed_work" label="Completed tasks / work" error={error("completed_work")} className="md:col-span-3">
          <Textarea id="completed_work" name="completed_work" defaultValue={value("completed_work")} maxLength={5000} placeholder="What got done today" />
        </FormField>
        <FormField name="pending_work" label="Pending work" error={error("pending_work")} className="md:col-span-3">
          <Textarea id="pending_work" name="pending_work" defaultValue={value("pending_work")} maxLength={5000} className="min-h-20" placeholder="What's carried over" />
        </FormField>
        <FormField name="notes" label="Notes" error={error("notes")} className="md:col-span-3">
          <Textarea id="notes" name="notes" defaultValue={value("notes")} maxLength={5000} className="min-h-20" />
        </FormField>
      </Card>
      <div className="flex gap-2">
        <SubmitButton pendingLabel="Saving…">{initial.id ? "Save changes" : "Save report"}</SubmitButton>
        <Link href="/admin/daily-reports" className={buttonStyles({ variant: "ghost" })}>Cancel</Link>
      </div>
    </form>
  );
}
