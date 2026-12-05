import "server-only";
import { isOption, TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from "@/components/admin/status";
import { istDay } from "@/lib/format";
import type { createClient } from "@/lib/supabase/server";
import { cleanSearch, isUuid, parsePage } from "./forms";

type Client = Awaited<ReturnType<typeof createClient>>;

export const DUE_FILTERS = [
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Due today" },
  { value: "week", label: "Due in 7 days" },
  { value: "none", label: "No due date" },
] as const;
type Due = (typeof DUE_FILTERS)[number]["value"];

export interface TaskFilters {
  view: "list" | "kanban";
  q: string;
  project?: string;
  assignee?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  due?: Due;
  page: number;
}

export function parseTaskFilters(sp: Record<string, string | undefined>): TaskFilters {
  return {
    view: sp.view === "kanban" ? "kanban" : "list",
    q: cleanSearch(sp.q),
    project: isUuid(sp.project) ? sp.project : undefined,
    assignee: isUuid(sp.assignee) ? sp.assignee : undefined,
    status: isOption(TASK_STATUSES, sp.status) ? sp.status : undefined,
    priority: isOption(TASK_PRIORITIES, sp.priority) ? sp.priority : undefined,
    due: DUE_FILTERS.find((d) => d.value === sp.due)?.value,
    page: parsePage(sp.page),
  };
}

export const TASK_COLUMNS =
  "id, title, status, priority, due_date, revision_count, position, project:projects(id, code, name), task_assignees(staff:staff(id, full_name))";

/** Tasks with the filters applied (no paging / ordering). The Kanban ignores the status filter. */
export function filteredTasks(supabase: Client, f: TaskFilters, opts: { count?: boolean; ignoreStatus?: boolean } = {}) {
  const columns = f.assignee ? `${TASK_COLUMNS}, picked:task_assignees!inner(staff_id)` : TASK_COLUMNS;
  let query = supabase.from("tasks").select(columns, opts.count ? { count: "exact" } : undefined);
  const today = istDay();
  if (f.q) query = query.ilike("title", `%${f.q}%`);
  if (f.project) query = query.eq("project_id", f.project);
  if (f.assignee) query = query.eq("picked.staff_id", f.assignee);
  if (f.status && !opts.ignoreStatus) query = query.eq("status", f.status);
  if (f.priority) query = query.eq("priority", f.priority);
  if (f.due === "overdue") query = query.lt("due_date", today).neq("status", "completed");
  if (f.due === "today") query = query.eq("due_date", today);
  if (f.due === "week") query = query.gte("due_date", today).lte("due_date", istDay(7));
  if (f.due === "none") query = query.is("due_date", null);
  return query;
}

export interface TaskRow {
  id: string; title: string; status: TaskStatus; priority: TaskPriority; due_date: string | null; revision_count: number; position: number;
  project: { id: string; code: string; name: string } | null;
  task_assignees: { staff: { id: string; full_name: string } | null }[];
}
