import "server-only";
import { istDay } from "@/lib/format";
import type { createClient } from "@/lib/supabase/server";
import { OPEN_PROJECT_STATUSES } from "./projects";
import { addDays, addMonths, dayOf, isDay, monthStart } from "./meetings";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Chart colours, checked with the dataviz palette validator (light surface, CVD-safe, ≥ 3:1). */
export const SERIES = { primary: "#2463b0", secondary: "#b87d06" } as const;

export type Preset = "this-month" | "last-month" | "last-3-months" | "this-year" | "custom";
export const PRESETS: { value: Exclude<Preset, "custom">; label: string }[] = [
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "last-3-months", label: "Last 3 months" },
  { value: "this-year", label: "This year" },
];

/** Period from ?preset= or ?from=&to= (custom). Defaults to this month. */
export function parsePeriod(sp: Record<string, string | undefined>): { from: string; to: string; preset: Preset } {
  const today = istDay();
  if (isDay(sp.from) && isDay(sp.to)) {
    const [from, to] = sp.from <= sp.to ? [sp.from, sp.to] : [sp.to, sp.from];
    // at most two years in one report
    return { from: from < addDays(to, -731) ? addDays(to, -731) : from, to, preset: "custom" };
  }
  const thisMonth = monthStart(today);
  switch (sp.preset) {
    case "last-month": return { from: addMonths(thisMonth, -1), to: addDays(thisMonth, -1), preset: "last-month" };
    case "last-3-months": return { from: addMonths(thisMonth, -2), to: today, preset: "last-3-months" };
    case "this-year": return { from: `${today.slice(0, 4)}-01-01`, to: today, preset: "this-year" };
    default: return { from: thisMonth, to: today, preset: "this-month" };
  }
}

const inRange = (day: string | null | undefined, from: string, to: string) => !!day && day >= from && day <= to;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

export interface StaffReportRow {
  id: string; name: string; workType: string; status: string;
  activeProjects: number; openTasks: number; overdueTasks: number; completedTasks: number;
  hours: number; grossPaise: number; paidPaise: number; balancePaise: number;
}

export interface Report {
  from: string; to: string; today: string;
  projects: {
    byStatus: Record<string, number>; overdue: number; total: number;
    created: number; completed: number; avgCompletionDays: number | null; completedSample: number;
    list: { id: string; code: string; name: string; client: string; status: string; deadline: string | null; createdDay: string; completedDay: string | null; daysToComplete: number | null; overdue: boolean }[];
  };
  tasks: { completed: number; open: number; overdue: number };
  months: { month: string; projectsCreated: number; projectsCompleted: number; tasksCompleted: number }[];
  staff: StaffReportRow[];
  costs: { grossPaise: number; paidPaise: number; balancePaise: number };
}

/** Everything the Performance Reports page and its CSV exports show, for one period. */
export async function buildReport(supabase: Client, from: string, to: string): Promise<Report> {
  const today = istDay();
  const [projects, tasks, staff, assignees, entries, payouts, daily] = await Promise.all([
    supabase.from("projects").select("id, code, name, status, deadline, start_date, created_at, completed_at, client:clients(company_name)"),
    supabase.from("tasks").select("id, status, due_date, completed_at, task_assignees(staff_id)"),
    supabase.from("staff").select("id, full_name, status, work_type").order("full_name"),
    supabase.from("project_assignees").select("project_id, staff_id"),
    supabase.from("work_entry_balances").select("staff_id, gross_paise, balance_paise, work_date"),
    supabase.from("payouts").select("amount_paise, paid_on, entry:work_entries(staff_id)").gte("paid_on", from).lte("paid_on", to),
    supabase.from("daily_reports").select("staff_id, hours").gte("report_date", from).lte("report_date", to),
  ]);

  // ---------------------------------------------------------------- projects
  const open = new Set<string>(OPEN_PROJECT_STATUSES);
  const byStatus: Record<string, number> = { new: 0, in_progress: 0, review: 0, approved: 0, on_hold: 0, completed: 0 };
  const list: Report["projects"]["list"] = [];
  let created = 0, completed = 0, overdue = 0, durationSum = 0, durationN = 0;
  const statusOf = new Map<string, string>();
  for (const p of projects.data ?? []) {
    statusOf.set(p.id, p.status);
    byStatus[p.status] = (byStatus[p.status] ?? 0) + 1;
    const createdDay = dayOf(p.created_at);
    const completedDay = p.completed_at ? dayOf(p.completed_at) : null;
    const isOverdue = !!p.deadline && p.deadline < today && p.status !== "completed";
    if (isOverdue) overdue++;
    if (inRange(createdDay, from, to)) created++;
    let days: number | null = null;
    if (completedDay) {
      days = Math.max(0, daysBetween(p.start_date ?? createdDay, completedDay));
      if (inRange(completedDay, from, to)) { completed++; durationSum += days; durationN++; }
    }
    list.push({ id: p.id, code: p.code, name: p.name, client: p.client?.company_name ?? "", status: p.status, deadline: p.deadline, createdDay, completedDay, daysToComplete: days, overdue: isOverdue });
  }

  // ---------------------------------------------------------------- months in the period (for the trend)
  const months: Report["months"] = [];
  for (let m = monthStart(from); m <= to && months.length < 24; m = addMonths(m, 1)) months.push({ month: m, projectsCreated: 0, projectsCompleted: 0, tasksCompleted: 0 });
  const monthRow = (day: string | null) => (day && inRange(day, from, to) ? months.find((x) => x.month === monthStart(day)) : undefined);
  for (const p of list) {
    const c = monthRow(p.createdDay); if (c) c.projectsCreated++;
    const d = monthRow(p.completedDay); if (d) d.projectsCompleted++;
  }

  // ---------------------------------------------------------------- tasks and people
  const rows = new Map<string, StaffReportRow>();
  for (const s of staff.data ?? []) {
    rows.set(s.id, { id: s.id, name: s.full_name, workType: s.work_type, status: s.status, activeProjects: 0, openTasks: 0, overdueTasks: 0, completedTasks: 0, hours: 0, grossPaise: 0, paidPaise: 0, balancePaise: 0 });
  }
  const taskTotals = { completed: 0, open: 0, overdue: 0 };
  for (const t of tasks.data ?? []) {
    const doneDay = t.completed_at ? dayOf(t.completed_at) : null;
    const done = t.status === "completed";
    const late = !done && !!t.due_date && t.due_date < today;
    if (done && inRange(doneDay, from, to)) { taskTotals.completed++; const m = monthRow(doneDay); if (m) m.tasksCompleted++; }
    if (!done) taskTotals.open++;
    if (late) taskTotals.overdue++;
    for (const a of t.task_assignees) {
      const r = rows.get(a.staff_id);
      if (!r) continue;
      if (!done) r.openTasks++;
      if (late) r.overdueTasks++;
      if (done && inRange(doneDay, from, to)) r.completedTasks++;
    }
  }
  for (const a of assignees.data ?? []) {
    const r = rows.get(a.staff_id);
    if (r && open.has(statusOf.get(a.project_id) ?? "")) r.activeProjects++;
  }
  for (const d of daily.data ?? []) { const r = rows.get(d.staff_id); if (r) r.hours += Number(d.hours ?? 0); }

  // ---------------------------------------------------------------- freelancer costs
  const costs = { grossPaise: 0, paidPaise: 0, balancePaise: 0 };
  for (const e of entries.data ?? []) {
    const r = e.staff_id ? rows.get(e.staff_id) : undefined;
    const bal = e.balance_paise ?? 0;
    costs.balancePaise += bal;
    if (r) r.balancePaise += bal;
    if (inRange(e.work_date, from, to)) {
      costs.grossPaise += e.gross_paise ?? 0;
      if (r) r.grossPaise += e.gross_paise ?? 0;
    }
  }
  for (const p of payouts.data ?? []) {
    costs.paidPaise += p.amount_paise;
    const r = p.entry?.staff_id ? rows.get(p.entry.staff_id) : undefined;
    if (r) r.paidPaise += p.amount_paise;
  }

  const staffRows = [...rows.values()].filter((r) => r.status === "active" || r.completedTasks || r.openTasks || r.grossPaise || r.paidPaise || r.balancePaise || r.hours);
  return {
    from, to, today,
    projects: {
      byStatus, overdue, total: list.length, created, completed,
      avgCompletionDays: durationN ? Math.round((durationSum / durationN) * 10) / 10 : null, completedSample: durationN,
      list: list.sort((a, b) => b.createdDay.localeCompare(a.createdDay)),
    },
    tasks: taskTotals,
    months,
    staff: staffRows,
    costs,
  };
}
