import type { Metadata } from "next";
import { BackLink } from "@/components/admin/common";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { projectOptions } from "@/lib/admin/projects";
import { staffOptions } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";
import { TaskForm } from "../TaskForm";

export const metadata: Metadata = { title: "New task" };

export default async function NewTaskPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  await requireAdmin();
  const { project } = await searchParams;
  const supabase = await createClient();
  const [projects, people] = await Promise.all([projectOptions(supabase), staffOptions(supabase)]);
  const projectId = isUuid(project) && projects.some((p) => p.id === project) ? project : "";
  // suggest the project's team as assignees
  const { data: team } = projectId ? await supabase.from("project_assignees").select("staff_id").eq("project_id", projectId) : { data: [] };
  const back = projectId ? `/admin/projects/${projectId}` : "/admin/tasks";

  return (
    <>
      <BackLink href={back}>{projectId ? "Project" : "Tasks"}</BackLink>
      <PageHeader title="New task" />
      <Card className="max-w-3xl p-5">
        <TaskForm projects={projects} people={people} cancelHref={back} initial={{
          project_id: projectId, title: "", description: "", priority: "medium", status: "todo", due_date: "", feedback: "",
          assignees: (team ?? []).map((t) => t.staff_id),
        }} />
      </Card>
    </>
  );
}
