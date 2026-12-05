import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { dayOf, timeOf } from "@/lib/admin/meetings";
import { projectOptions } from "@/lib/admin/projects";
import { staffOptions } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";
import { MeetingForm } from "../../MeetingForm";

export const metadata: Metadata = { title: "Edit meeting" };

export default async function EditMeetingPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: m }, projects, { data: clients }] = await Promise.all([
    supabase.from("meetings").select("*, meeting_participants(staff_id, client_id, guest_name, guest_email)").eq("id", id).maybeSingle(),
    projectOptions(supabase),
    supabase.from("clients").select("id, company_name, contact_person").order("company_name"),
  ]);
  if (!m) notFound();
  const parts = m.meeting_participants;
  const staffIds = parts.map((p) => p.staff_id).filter((x): x is string => !!x);
  const people = await staffOptions(supabase, staffIds);

  return (
    <>
      <BackLink href={`/admin/meetings/${id}`}>{m.title}</BackLink>
      <PageHeader title="Edit meeting" />
      <div className="max-w-4xl">
        <MeetingForm projects={projects} people={people} clients={clients ?? []} initial={{
          id: m.id, title: m.title, date: dayOf(m.starts_at), start_time: timeOf(m.starts_at), end_time: timeOf(m.ends_at),
          project_id: m.project_id ?? "", meeting_url: m.meeting_url ?? "", agenda: m.agenda ?? "", notes: m.notes ?? "", follow_ups: m.follow_ups ?? "",
          staff_ids: staffIds, client_ids: parts.map((p) => p.client_id).filter((x): x is string => !!x),
          guests: parts.filter((p) => p.guest_email).map((p) => (p.guest_name ? `${p.guest_name} <${p.guest_email}>` : p.guest_email)).join("\n"),
        }} />
      </div>
    </>
  );
}
