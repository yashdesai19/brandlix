"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, FormField, formHelpers, PeoplePicker } from "@/components/admin/form";
import { PROJECT_CATEGORIES, PROJECT_STATUSES } from "@/components/admin/status";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { buttonStyles, Card, Input, Select, Textarea } from "@/components/admin/ui";
import type { FormState } from "@/lib/admin/forms";
import { saveProject } from "./actions";

export interface ProjectFormValues {
  id?: string; code?: string; client_id: string; name: string; category: string; status: string; description: string;
  budget_paise: string; start_date: string; deadline: string; reference_links: string; notes: string; assignees: string[];
}

export function ProjectForm({ initial, clients, people }: {
  initial: ProjectFormValues;
  clients: { id: string; company_name: string }[];
  people: { id: string; full_name: string; status: string; work_type: string }[];
}) {
  const [state, action] = useActionState<FormState, FormData>(saveProject, null);
  const { value, list, error, formKey } = formHelpers(state, { ...initial });
  const references = state?.values ? value("reference_links") : initial.reference_links;

  return (
    <form key={formKey} action={action} className="grid gap-6" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormError state={state} />

      <Card className="grid gap-5 p-5 md:grid-cols-2">
        <FormField name="client_id" label="Client" error={error("client_id")}
          hint={clients.length ? undefined : "No clients yet: add one first."}>
          <Select id="client_id" name="client_id" defaultValue={value("client_id")} required>
            <option value="">Choose a client…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.company_name}</option>)}
          </Select>
        </FormField>
        <FormField name="name" label="Project name" error={error("name")}>
          <Input id="name" name="name" defaultValue={value("name")} required maxLength={160} autoComplete="off" />
        </FormField>
        <FormField name="category" label="Category" error={error("category")}>
          <Select id="category" name="category" defaultValue={value("category") || "logo_branding"}>
            {PROJECT_CATEGORIES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormField>
        <FormField name="status" label="Status" error={error("status")}>
          <Select id="status" name="status" defaultValue={value("status") || "new"}>
            {PROJECT_STATUSES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormField>
        <FormField name="start_date" label="Start date" error={error("start_date")}>
          <Input id="start_date" name="start_date" type="date" defaultValue={value("start_date")} />
        </FormField>
        <FormField name="deadline" label="Deadline" error={error("deadline")}>
          <Input id="deadline" name="deadline" type="date" defaultValue={value("deadline")} />
        </FormField>
        <FormField name="budget_paise" label="Budget (₹)" hint="Optional" error={error("budget_paise")}>
          <Input id="budget_paise" name="budget_paise" inputMode="decimal" defaultValue={value("budget_paise")} placeholder="e.g. 1,20,000" />
        </FormField>
        <div className="hidden md:block" />
        <FormField name="description" label="Description" error={error("description")} className="md:col-span-2">
          <Textarea id="description" name="description" defaultValue={value("description")} maxLength={5000} placeholder="What the client needs, deliverables, formats…" />
        </FormField>
      </Card>

      <Card className="grid gap-5 p-5">
        <PeoplePicker name="assignees" legend="Assigned designer(s)" people={people} selected={list("assignees")} />
        {error("assignees") && <p className="-mt-3 text-[13px] text-danger">{error("assignees")}</p>}
        <FormField name="reference_links" label="References" hint="One web link per line (moodboards, Drive folders, examples)." error={error("reference_links")}>
          <Textarea id="reference_links" name="reference_links" defaultValue={references} className="min-h-24 font-mono text-[13px]" placeholder="https://" />
        </FormField>
        <FormField name="notes" label="Internal notes" hint="Only admins see these." error={error("notes")}>
          <Textarea id="notes" name="notes" defaultValue={value("notes")} maxLength={5000} />
        </FormField>
      </Card>

      <div className="flex gap-2">
        <SubmitButton pendingLabel="Saving…">{initial.id ? "Save changes" : "Create project"}</SubmitButton>
        <Link href={initial.id ? `/admin/projects/${initial.id}` : "/admin/projects"} className={buttonStyles({ variant: "ghost" })}>Cancel</Link>
      </div>
    </form>
  );
}
