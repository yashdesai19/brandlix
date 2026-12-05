"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, FormField, formHelpers, PeoplePicker } from "@/components/admin/form";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/components/admin/status";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { buttonStyles, Input, Select, Textarea } from "@/components/admin/ui";
import type { FormState } from "@/lib/admin/forms";
import { saveTask } from "./actions";

export interface TaskFormValues {
  id?: string; project_id: string; title: string; description: string; priority: string; status: string;
  due_date: string; feedback: string; assignees: string[];
}

export function TaskForm({ initial, projects, people, cancelHref }: {
  initial: TaskFormValues;
  projects: { id: string; code: string; name: string }[];
  people: { id: string; full_name: string; status: string; work_type: string }[];
  cancelHref: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveTask, null);
  const { value, list, error, formKey } = formHelpers(state, { ...initial });
  return (
    <form key={formKey} action={action} className="grid gap-5" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormError state={state} />
      <div className="grid gap-5 md:grid-cols-2">
        <FormField name="title" label="Task title" error={error("title")} className="md:col-span-2">
          <Input id="title" name="title" defaultValue={value("title")} required maxLength={200} autoComplete="off" />
        </FormField>
        <FormField name="project_id" label="Project" error={error("project_id")}>
          <Select id="project_id" name="project_id" defaultValue={value("project_id")} required>
            <option value="">Choose a project…</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
          </Select>
        </FormField>
        <FormField name="due_date" label="Due date" error={error("due_date")}>
          <Input id="due_date" name="due_date" type="date" defaultValue={value("due_date")} />
        </FormField>
        <FormField name="priority" label="Priority" error={error("priority")}>
          <Select id="priority" name="priority" defaultValue={value("priority") || "medium"}>
            {TASK_PRIORITIES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormField>
        <FormField name="status" label="Status" error={error("status")}>
          <Select id="status" name="status" defaultValue={value("status") || "todo"}>
            {TASK_STATUSES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormField>
        <FormField name="description" label="Description" error={error("description")} className="md:col-span-2">
          <Textarea id="description" name="description" defaultValue={value("description")} maxLength={5000} placeholder="What to make, sizes, formats, copy…" />
        </FormField>
        <FormField name="feedback" label="Feedback" hint="Required when the status is Revision Required." error={error("feedback")} className="md:col-span-2">
          <Textarea id="feedback" name="feedback" defaultValue={value("feedback")} maxLength={5000} className="min-h-20" placeholder="Review notes for the designer" />
        </FormField>
      </div>
      <PeoplePicker name="assignees" legend="Assigned to" people={people} selected={list("assignees")} />
      {error("assignees") && <p className="-mt-3 text-[13px] text-danger">{error("assignees")}</p>}
      <div className="flex gap-2">
        <SubmitButton pendingLabel="Saving…">{initial.id ? "Save changes" : "Create task"}</SubmitButton>
        <Link href={cancelHref} className={buttonStyles({ variant: "ghost" })}>Cancel</Link>
      </div>
    </form>
  );
}
