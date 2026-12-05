"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isOption, PROJECT_STATUSES } from "@/components/admin/status";
import { requireAdmin } from "@/lib/admin/auth";
import { dbErrorMessage, formValues, invalid, isUuid, type FormState } from "@/lib/admin/forms";
import { projectSchema, syncAssignees } from "@/lib/admin/projects";
import { createClient } from "@/lib/supabase/server";

export async function saveProject(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd, ["assignees"]);
  const rawId = fd.get("id");
  const editing = typeof rawId === "string" && rawId !== "";
  if (editing && !isUuid(rawId)) return { error: "Something was missing. Reload the page and try again.", values };
  const parsed = projectSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const { assignees, ...row } = parsed.data;
  const supabase = await createClient();
  const { data, error } = editing
    ? await supabase.from("projects").update(row).eq("id", rawId).select("id").maybeSingle()
    : await supabase.from("projects").insert(row).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error), values };

  const teamSaved = await syncAssignees(supabase, "project", data.id, assignees);
  revalidatePath("/admin", "layout");
  redirect(`/admin/projects/${data.id}?notice=${teamSaved ? "saved" : "team-failed"}`);
}

export async function setProjectStatus(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  const status = fd.get("status");
  if (!isUuid(id) || !isOption(PROJECT_STATUSES, status)) return;
  const supabase = await createClient();
  await supabase.from("projects").update({ status }).eq("id", id);
  revalidatePath("/admin", "layout");
}

/**
 * Deletes the project with its tasks. Refused while it has files (their binaries live in storage)
 * or payment records (those belong to the freelancer's history).
 */
export async function deleteProject(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  if (!isUuid(id) || fd.get("confirm") !== "yes") return;
  const supabase = await createClient();
  const [files, work] = await Promise.all([
    supabase.from("file_assets").select("id", { count: "exact", head: true }).eq("project_id", id),
    supabase.from("work_entries").select("id", { count: "exact", head: true }).eq("project_id", id),
  ]);
  if (files.error || work.error || (files.count ?? 0) > 0 || (work.count ?? 0) > 0) redirect(`/admin/projects/${id}?notice=delete-blocked`);
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) redirect(`/admin/projects/${id}?notice=delete-blocked`);
  revalidatePath("/admin", "layout");
  redirect("/admin/projects?notice=deleted");
}
