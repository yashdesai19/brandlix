"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { dbErrorMessage, formValues, invalid, isUuid, zText, type FormState } from "@/lib/admin/forms";
import { meetingSchema, toMoment } from "@/lib/admin/meetings";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

export async function saveMeeting(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd, ["staff_ids", "client_ids"]);
  const rawId = fd.get("id");
  const editing = typeof rawId === "string" && rawId !== "";
  if (editing && !isUuid(rawId)) return { error: "Something was missing. Reload the page and try again.", values };
  const parsed = meetingSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const m = parsed.data;
  const row = {
    title: m.title, project_id: m.project_id, meeting_url: m.meeting_url, agenda: m.agenda, notes: m.notes, follow_ups: m.follow_ups,
    starts_at: toMoment(m.date, m.start_time), ends_at: toMoment(m.date, m.end_time),
  };
  const supabase = await createClient();
  const { data, error } = editing
    ? await supabase.from("meetings").update(row).eq("id", rawId).select("id").maybeSingle()
    : await supabase.from("meetings").insert(row).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error), values };

  // participants: replace the whole list (they have no history of their own)
  const people = [
    ...m.staff_ids.map((staff_id) => ({ meeting_id: data.id, staff_id })),
    ...m.client_ids.map((client_id) => ({ meeting_id: data.id, client_id })),
    ...m.guests.map((g) => ({ meeting_id: data.id, ...g })),
  ];
  const { error: delErr } = await supabase.from("meeting_participants").delete().eq("meeting_id", data.id);
  const { error: insErr } = delErr || !people.length ? { error: delErr } : await supabase.from("meeting_participants").insert(people);

  revalidatePath("/admin", "layout");
  redirect(`/admin/meetings/${data.id}?notice=${delErr || insErr ? "people-failed" : "saved"}`);
}

const notesSchema = z.object({ notes: zText.optional(5000, "Notes"), follow_ups: zText.optional(5000, "Follow-up actions") });

/** Notes and follow-up actions, written during or after the meeting. */
export async function saveMeetingNotes(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd);
  const id = fd.get("id");
  if (!isUuid(id)) return { error: "Something was missing. Reload the page and try again.", values };
  const parsed = notesSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  const { error } = await supabase.from("meetings").update(parsed.data).eq("id", id);
  if (error) return { error: dbErrorMessage(error), values };
  revalidatePath("/admin", "layout");
  return { values: { ...values, saved: "yes" } };
}

export async function deleteMeeting(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  if (!isUuid(id) || fd.get("confirm") !== "yes") return;
  const supabase = await createClient();
  await supabase.from("meetings").delete().eq("id", id);
  revalidatePath("/admin", "layout");
  redirect("/admin/meetings?notice=deleted");
}
