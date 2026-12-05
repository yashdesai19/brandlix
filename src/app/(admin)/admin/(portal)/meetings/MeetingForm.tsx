"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, FormField, formHelpers, PeoplePicker } from "@/components/admin/form";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { buttonStyles, Card, Input, Select, Textarea } from "@/components/admin/ui";
import type { FormState } from "@/lib/admin/forms";
import { saveMeeting } from "./actions";

export interface MeetingFormValues {
  id?: string; title: string; date: string; start_time: string; end_time: string; project_id: string; meeting_url: string;
  agenda: string; notes: string; follow_ups: string; staff_ids: string[]; client_ids: string[]; guests: string;
}

export function MeetingForm({ initial, projects, people, clients }: {
  initial: MeetingFormValues;
  projects: { id: string; code: string; name: string }[];
  people: { id: string; full_name: string; status: string; work_type: string }[];
  clients: { id: string; company_name: string; contact_person: string | null }[];
}) {
  const [state, action] = useActionState<FormState, FormData>(saveMeeting, null);
  const { value, list, error, formKey } = formHelpers(state, { ...initial });
  const guests = state?.values ? String(state.values.guests ?? "") : initial.guests;

  return (
    <form key={formKey} action={action} className="grid gap-6" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormError state={state} />

      <Card className="grid gap-5 p-5 md:grid-cols-3">
        <FormField name="title" label="Title" error={error("title")} className="md:col-span-3">
          <Input id="title" name="title" defaultValue={value("title")} required maxLength={200} autoComplete="off" placeholder="e.g. Logo review with Kettle & Crumb" />
        </FormField>
        <FormField name="date" label="Date" error={error("date")}>
          <Input id="date" name="date" type="date" defaultValue={value("date")} required />
        </FormField>
        <FormField name="start_time" label="Starts (IST)" error={error("start_time")}>
          <Input id="start_time" name="start_time" type="time" defaultValue={value("start_time")} required />
        </FormField>
        <FormField name="end_time" label="Ends (IST)" error={error("end_time")}>
          <Input id="end_time" name="end_time" type="time" defaultValue={value("end_time")} required />
        </FormField>
        <FormField name="project_id" label="Related project" hint="Optional" error={error("project_id")} className="md:col-span-2">
          <Select id="project_id" name="project_id" defaultValue={value("project_id")}>
            <option value="">No project</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
          </Select>
        </FormField>
        <FormField name="meeting_url" label="Meeting link" hint="Google Meet, Zoom or any link" error={error("meeting_url")}>
          <Input id="meeting_url" name="meeting_url" type="url" defaultValue={value("meeting_url")} placeholder="https://meet.google.com/…" />
        </FormField>
        <FormField name="agenda" label="Agenda" error={error("agenda")} className="md:col-span-3">
          <Textarea id="agenda" name="agenda" defaultValue={value("agenda")} maxLength={5000} className="min-h-24" />
        </FormField>
      </Card>

      <Card className="grid gap-5 p-5">
        <h2 className="font-display text-[17px] font-semibold tracking-tight">Participants</h2>
        <PeoplePicker name="staff_ids" legend="Team" people={people} selected={list("staff_ids")} />
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-[13px] font-semibold">Clients</legend>
          {clients.length ? (
            <div className="grid max-h-48 gap-1 overflow-y-auto rounded-lg border border-line bg-white p-2 sm:grid-cols-2">
              {clients.map((c) => (
                <label key={c.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-paper">
                  <input type="checkbox" name="client_ids" value={c.id} defaultChecked={list("client_ids").includes(c.id)} className="size-4 accent-[#161513]" />
                  <span className="truncate">{c.company_name}</span>
                  {c.contact_person && <span className="ml-auto truncate text-[11px] text-stone">{c.contact_person}</span>}
                </label>
              ))}
            </div>
          ) : <p className="text-sm text-muted">No clients yet.</p>}
        </fieldset>
        <FormField name="guests" label="Guests" hint="One per line: Name <email>, or just the email." error={error("guests")}>
          <Textarea id="guests" name="guests" defaultValue={guests} className="min-h-20 font-mono text-[13px]" placeholder="Riya Patel <riya@example.com>" />
        </FormField>
      </Card>

      <Card className="grid gap-5 p-5 md:grid-cols-2">
        <FormField name="notes" label="Meeting notes" error={error("notes")}>
          <Textarea id="notes" name="notes" defaultValue={value("notes")} maxLength={5000} />
        </FormField>
        <FormField name="follow_ups" label="Follow-up actions" error={error("follow_ups")}>
          <Textarea id="follow_ups" name="follow_ups" defaultValue={value("follow_ups")} maxLength={5000} />
        </FormField>
      </Card>

      <div className="flex gap-2">
        <SubmitButton pendingLabel="Saving…">{initial.id ? "Save changes" : "Schedule meeting"}</SubmitButton>
        <Link href={initial.id ? `/admin/meetings/${initial.id}` : "/admin/meetings"} className={buttonStyles({ variant: "ghost" })}>Cancel</Link>
      </div>
    </form>
  );
}
