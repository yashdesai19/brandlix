import type { Metadata } from "next";
import { BackLink } from "@/components/admin/common";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { projectOptions } from "@/lib/admin/projects";
import { createClient } from "@/lib/supabase/server";
import { UploadForm } from "../UploadForm";

export const metadata: Metadata = { title: "Upload file" };

export default async function NewFilePage({ searchParams }: { searchParams: Promise<{ project?: string; task?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const supabase = await createClient();
  const [projects, { data: tasks }] = await Promise.all([
    projectOptions(supabase),
    supabase.from("tasks").select("id, title, project_id").order("created_at"),
  ]);
  const task = isUuid(sp.task) ? (tasks ?? []).find((t) => t.id === sp.task) : undefined;
  const project = task?.project_id ?? (isUuid(sp.project) && projects.some((p) => p.id === sp.project) ? sp.project : "");
  const back = task ? `/admin/tasks/${task.id}` : project ? `/admin/projects/${project}` : "/admin/files";

  return (
    <>
      <BackLink href={back}>{task ? "Task" : project ? "Project" : "Files & Approvals"}</BackLink>
      <PageHeader title="Upload a file" description="A new file starts as version 1, pending review. Upload changes later as new versions of the same file." />
      <Card className="max-w-3xl p-5">
        <UploadForm projects={projects} tasks={tasks ?? []} presetProject={project} presetTask={task?.id ?? ""} />
      </Card>
    </>
  );
}
