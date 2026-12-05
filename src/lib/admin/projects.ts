import "server-only";
import { z } from "zod";
import { PROJECT_CATEGORIES, PROJECT_STATUSES, TASK_PRIORITIES, TASK_STATUSES } from "@/components/admin/status";
import type { createClient } from "@/lib/supabase/server";
import { isUuid, zDate, zEnum, zRupees, zText, zUuidList } from "./forms";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Statuses that count as "open" work (not completed, not paused). */
export const OPEN_PROJECT_STATUSES = ["new", "in_progress", "review", "approved"] as const;

const referenceLinks = z.string().transform((v, ctx) => {
  const links = [...new Set(v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))];
  if (links.length > 20) ctx.addIssue({ code: "custom", message: "Up to 20 reference links." });
  const bad = links.find((l) => !/^https?:\/\/[^\s]+$/i.test(l) || l.length > 500);
  if (bad) ctx.addIssue({ code: "custom", message: `"${bad.slice(0, 40)}" isn't a web link. Each line must start with https://` });
  return links;
});

export const projectSchema = z.object({
  client_id: z.string().refine(isUuid, "Choose a client."),
  name: zText.required(160, "Project name"),
  category: zEnum(PROJECT_CATEGORIES.map((o) => o.value), "Choose a category."),
  status: zEnum(PROJECT_STATUSES.map((o) => o.value), "Choose a status."),
  description: zText.optional(5000, "Description"),
  budget_paise: zRupees("Budget"),
  start_date: zDate,
  deadline: zDate,
  reference_links: referenceLinks,
  notes: zText.optional(5000, "Notes"),
  assignees: zUuidList,
}).refine((v) => !v.start_date || !v.deadline || v.deadline >= v.start_date, { when: (p) => !p.issues.some((i) => i.path?.[0] === "start_date" || i.path?.[0] === "deadline"), path: ["deadline"], message: "The deadline can't be before the start date." });

export const taskSchema = z.object({
  project_id: z.string().refine(isUuid, "Choose a project."),
  title: zText.required(200, "Task title"),
  description: zText.optional(5000, "Description"),
  priority: zEnum(TASK_PRIORITIES.map((o) => o.value), "Choose a priority."),
  status: zEnum(TASK_STATUSES.map((o) => o.value), "Choose a status."),
  due_date: zDate,
  feedback: zText.optional(5000, "Feedback"),
  assignees: zUuidList,
}).refine((v) => v.status !== "revision_required" || !!v.feedback, { when: (p) => !p.issues.some((i) => i.path?.[0] === "status" || i.path?.[0] === "feedback"), path: ["feedback"], message: "Say what needs to change when asking for a revision." });

/**
 * Make a project's or task's assignees exactly `staffIds`: remove the others, add the new ones.
 * Each change is written to the activity log by a database trigger.
 */
export async function syncAssignees(supabase: Client, kind: "project" | "task", parentId: string, staffIds: string[]): Promise<boolean> {
  if (kind === "project") {
    const { data: current, error } = await supabase.from("project_assignees").select("staff_id").eq("project_id", parentId);
    if (error) return false;
    const have = new Set(current.map((r) => r.staff_id));
    const remove = [...have].filter((id) => !staffIds.includes(id));
    const add = staffIds.filter((id) => !have.has(id));
    const results = await Promise.all([
      remove.length ? supabase.from("project_assignees").delete().eq("project_id", parentId).in("staff_id", remove) : null,
      add.length ? supabase.from("project_assignees").insert(add.map((staff_id) => ({ project_id: parentId, staff_id }))) : null,
    ]);
    return results.every((r) => !r?.error);
  }
  const { data: current, error } = await supabase.from("task_assignees").select("staff_id").eq("task_id", parentId);
  if (error) return false;
  const have = new Set(current.map((r) => r.staff_id));
  const remove = [...have].filter((id) => !staffIds.includes(id));
  const add = staffIds.filter((id) => !have.has(id));
  const results = await Promise.all([
    remove.length ? supabase.from("task_assignees").delete().eq("task_id", parentId).in("staff_id", remove) : null,
    add.length ? supabase.from("task_assignees").insert(add.map((staff_id) => ({ task_id: parentId, staff_id }))) : null,
  ]);
  return results.every((r) => !r?.error);
}

/** Projects for pickers, newest first (completed ones last). */
export async function projectOptions(supabase: Client) {
  const { data } = await supabase.from("projects").select("id, code, name, status, client:clients(company_name)").order("created_at", { ascending: false });
  return (data ?? []).sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed"));
}
