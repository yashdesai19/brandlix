"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isOption, TASK_STATUSES } from "@/components/admin/status";
import { requireAdmin } from "@/lib/admin/auth";
import { dbErrorMessage, formValues, invalid, isUuid, type FormState } from "@/lib/admin/forms";
import { syncAssignees, taskSchema } from "@/lib/admin/projects";
import { createClient } from "@/lib/supabase/server";

export async function saveTask(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd, ["assignees"]);
  const rawId = fd.get("id");
  const editing = typeof rawId === "string" && rawId !== "";
  if (editing && !isUuid(rawId)) return { error: "Something was missing. Reload the page and try again.", values };
  const parsed = taskSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const { assignees, ...row } = parsed.data;
  const supabase = await createClient();
  let id: string;
  if (editing) {
    const { data, error } = await supabase.from("tasks").update(row).eq("id", rawId).select("id").maybeSingle();
    if (error || !data) return { error: dbErrorMessage(error), values };
    id = data.id;
  } else {
    // new cards go to the bottom of their Kanban column
    const { data: last } = await supabase.from("tasks").select("position").eq("status", row.status).order("position", { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await supabase.from("tasks").insert({ ...row, position: (last?.position ?? 0) + 1024 }).select("id").single();
    if (error || !data) return { error: dbErrorMessage(error), values };
    id = data.id;
  }
  const teamSaved = await syncAssignees(supabase, "task", id, assignees);
  revalidatePath("/admin", "layout");
  redirect(`/admin/tasks/${id}?notice=${teamSaved ? "saved" : "team-failed"}`);
}

export type MoveResult = { ok: true } | { ok: false; error: string };

/**
 * Kanban drop: put task `id` in column `status`, in the order given by `orderedIds`
 * (the whole target column after the drop). Positions are renumbered 1024, 2048, … and only
 * changed rows are written. Reordering alone is not logged; a column change is (status change).
 */
export async function moveTask(id: string, status: string, orderedIds: string[]): Promise<MoveResult> {
  await requireAdmin();
  if (!isUuid(id) || !isOption(TASK_STATUSES, status) || !Array.isArray(orderedIds) || orderedIds.length > 500
      || !orderedIds.every(isUuid) || !orderedIds.includes(id)) {
    return { ok: false, error: "That move couldn't be read. Reload the board." };
  }
  const supabase = await createClient();
  const { data: current, error } = await supabase.from("tasks").select("id, status, position").in("id", orderedIds);
  if (error || !current) return { ok: false, error: "Couldn't move the card. Try again." };
  const byId = new Map(current.map((t) => [t.id, t]));

  const moved = byId.get(id);
  if (!moved) return { ok: false, error: "That task no longer exists. Reload the board." };
  const position = (orderedIds.indexOf(id) + 1) * 1024;
  if (moved.status !== status || moved.position !== position) {
    const { error: e1 } = await supabase.from("tasks").update({ status, position }).eq("id", id);
    if (e1) return { ok: false, error: "Couldn't move the card. Try again." };
  }
  const others = orderedIds.map((tid, i) => ({ tid, pos: (i + 1) * 1024 }))
    .filter(({ tid, pos }) => tid !== id && byId.get(tid)?.status === status && byId.get(tid)?.position !== pos);
  await Promise.all(others.map(({ tid, pos }) => supabase.from("tasks").update({ position: pos }).eq("id", tid)));

  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function deleteTask(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  if (!isUuid(id) || fd.get("confirm") !== "yes") return;
  const supabase = await createClient();
  const { data } = await supabase.from("tasks").delete().eq("id", id).select("project_id").maybeSingle();
  revalidatePath("/admin", "layout");
  redirect(data ? `/admin/projects/${data.project_id}?notice=task-deleted` : "/admin/tasks");
}
