import type { Metadata } from "next";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { isDay } from "@/lib/admin/meetings";
import { projectOptions } from "@/lib/admin/projects";
import { staffOptions } from "@/lib/admin/staff";
import { istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { MeetingForm } from "../MeetingForm";

export const metadata: Metadata = { title: "Schedule meeting" };

export default async function NewMeetingPage({ searchParams }: { searchParams: Promise<{ date?: string; project?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const supabase = await createClient();
  const [projects, people, { data: clients }] = await Promise.all([
    projectOptions(supabase), staffOptions(supabase),
    supabase.from("clients").select("id, company_name, contact_person").order("company_name"),
  ]);
  const projectId = isUuid(sp.project) && projects.some((p) => p.id === sp.project) ? sp.project : "";
  // a meeting about a project usually includes its team and its client
  const [{ data: team }, { data: proj }] = projectId
    ? await Promise.all([
        supabase.from("project_assignees").select("staff_id").eq("project_id", projectId),
        supabase.from("projects").select("client_id").eq("id", projectId).maybeSingle(),
      ])
    : [{ data: [] }, { data: null }];

  return (
    <>
      <BackLink href={projectId ? `/admin/projects/${projectId}` : "/admin/meetings"}>{projectId ? "Project" : "Meetings"}</BackLink>
      <PageHeader title="Schedule a meeting" description="Paste a Google Meet (or any) link; links are not created automatically." />
      <div className="max-w-4xl">
        <MeetingForm projects={projects} people={people} clients={clients ?? []} initial={{
          title: "", date: isDay(sp.date) ? sp.date : istDay(), start_time: "11:00", end_time: "11:30", project_id: projectId,
          meeting_url: "", agenda: "", notes: "", follow_ups: "",
          staff_ids: (team ?? []).map((t) => t.staff_id), client_ids: proj?.client_id ? [proj.client_id] : [], guests: "",
        }} />
      </div>
    </>
  );
}
