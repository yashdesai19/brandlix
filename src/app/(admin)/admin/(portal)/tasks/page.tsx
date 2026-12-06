import { KanbanSquare, List, ListChecks, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar, FilterSearch, FilterSelect, listHref, Pagination, redirectIfPastEnd, PeopleList, tdClass, TableHead } from "@/components/admin/common";
import { optionFor, TASK_PRIORITIES, TASK_STATUSES } from "@/components/admin/status";
import { Alert, Badge, buttonStyles, Card, cn, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { projectOptions } from "@/lib/admin/projects";
import { staffOptions } from "@/lib/admin/staff";
import { DUE_FILTERS, filteredTasks, parseTaskFilters, type TaskFilters, type TaskRow } from "@/lib/admin/tasks";
import { formatShortDate, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { KanbanBoard } from "./KanbanBoard";

export const metadata: Metadata = { title: "Tasks" };
const PAGE_SIZE = 30;
const KANBAN_LIMIT = 400;

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const f = parseTaskFilters(sp);
  const today = istDay();
  const supabase = await createClient();
  const kanban = f.view === "kanban";

  const fromRow = (f.page - 1) * PAGE_SIZE;
  const listQuery = kanban
    ? filteredTasks(supabase, f, { ignoreStatus: true }).order("position").order("created_at").limit(KANBAN_LIMIT)
    : filteredTasks(supabase, f, { count: true }).order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).range(fromRow, fromRow + PAGE_SIZE - 1);
  const [list, projects, people] = await Promise.all([listQuery, projectOptions(supabase), staffOptions(supabase)]);
  const rows = (list.data ?? []) as unknown as TaskRow[];
  const total = list.count ?? rows.length;

  const base: Record<string, string | number | undefined> = { view: kanban ? "kanban" : undefined, q: f.q, project: f.project, assignee: f.assignee, status: kanban ? undefined : f.status, priority: f.priority, due: f.due };
  if (!kanban) redirectIfPastEnd(list.error, listHref("/admin/tasks", base));
  const filtered = !!(f.q || f.project || f.assignee || (!kanban && f.status) || f.priority || f.due);
  const switchHref = (view: TaskFilters["view"]) => listHref("/admin/tasks", { ...base, view: view === "kanban" ? "kanban" : undefined, status: view === "kanban" ? undefined : f.status });
  const newHref = f.project ? `/admin/tasks/new?project=${f.project}` : "/admin/tasks/new";

  return (
    <>
      <PageHeader eyebrow="Operations" title="Tasks" description="Work across every project. Overdue tasks are marked in red."
        actions={
          <>
            <nav aria-label="View" className="flex rounded-full bg-white p-1 ring-1 ring-line">
              {(["list", "kanban"] as const).map((v) => (
                <Link key={v} href={switchHref(v)} aria-current={f.view === v ? "page" : undefined}
                  className={cn("inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition", f.view === v ? "bg-ink text-ivory" : "text-muted hover:text-ink")}>
                  {v === "list" ? <List aria-hidden className="size-4" /> : <KanbanSquare aria-hidden className="size-4" />}{v === "list" ? "List" : "Kanban"}
                </Link>
              ))}
            </nav>
            <Link href={newHref} className={buttonStyles({ variant: "signal", size: "sm" })}><Plus aria-hidden className="size-4" /> New task</Link>
          </>
        } />
      {sp.notice === "deleted" && <Alert tone="success" className="mb-4">Task deleted.</Alert>}

      <FilterBar clearHref={kanban ? "/admin/tasks?view=kanban" : "/admin/tasks"} active={filtered}>
        {kanban && <input type="hidden" name="view" value="kanban" />}
        <FilterSearch value={f.q} placeholder="Task title" />
        <FilterSelect name="project" label="Project" value={f.project ?? ""} options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} />
        <FilterSelect name="assignee" label="Assignee" value={f.assignee ?? ""} options={people.map((p) => ({ value: p.id, label: p.full_name }))} allLabel="Anyone" />
        {!kanban && <FilterSelect name="status" label="Status" value={f.status ?? ""} options={TASK_STATUSES} />}
        <FilterSelect name="priority" label="Priority" value={f.priority ?? ""} options={TASK_PRIORITIES} />
        <FilterSelect name="due" label="Deadline" value={f.due ?? ""} options={[...DUE_FILTERS]} allLabel="Any" />
      </FilterBar>

      {kanban ? (
        <>
          <KanbanBoard key={rows.map((r) => `${r.id}:${r.status}:${r.position}`).join()} tasks={rows} today={today} />
          {rows.length >= KANBAN_LIMIT && <p className="mt-2 text-xs text-muted">Showing the first {KANBAN_LIMIT} tasks. Use the filters to narrow the board.</p>}
        </>
      ) : (
        <>
          <Card className="overflow-hidden">
            {rows.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-sm">
                  <TableHead columns={["Task", "Assigned to", "Priority", "Due", "Status", "Revisions"]} />
                  <tbody className="divide-y divide-line">
                    {rows.map((t) => {
                      const st = optionFor(TASK_STATUSES, t.status);
                      const pr = optionFor(TASK_PRIORITIES, t.priority);
                      const late = t.status !== "completed" && !!t.due_date && t.due_date < today;
                      return (
                        <tr key={t.id} className={cn("group relative transition hover:bg-paper", late && "bg-danger/[0.03]")}>
                          <td className={tdClass}>
                            <Link href={`/admin/tasks/${t.id}`} className="font-semibold after:absolute after:inset-0 group-hover:underline">{t.title}</Link>
                            <p className="text-xs text-muted">{t.project?.code} · {t.project?.name}</p>
                          </td>
                          <td className={`${tdClass} max-w-[220px]`}><PeopleList people={t.task_assignees.map((a) => a.staff).filter((s) => !!s)} /></td>
                          <td className={tdClass}><Badge tone={pr.tone}>{pr.label}</Badge></td>
                          <td className={cn(tdClass, "whitespace-nowrap", late ? "font-semibold text-danger" : "text-muted")}>
                            {t.due_date ? (t.due_date === today ? "Today" : formatShortDate(t.due_date)) : "—"}{late && <span className="ml-2"><Badge tone="danger">Overdue</Badge></span>}
                          </td>
                          <td className={tdClass}><Badge tone={st.tone}>{st.label}</Badge></td>
                          <td className={`${tdClass} tabular-nums text-muted`}>{t.revision_count || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState icon={<ListChecks />} title={filtered ? "No tasks match" : "No tasks yet"}>
                {filtered ? <Link href="/admin/tasks" className="underline underline-offset-4">Clear filters</Link> : "Create tasks inside a project and assign them to your team."}
              </EmptyState>
            )}
          </Card>
          <Pagination page={f.page} pages={Math.max(1, Math.ceil(total / PAGE_SIZE))} total={total} noun="tasks" href={(page) => listHref("/admin/tasks", { ...base, page })} />
        </>
      )}
    </>
  );
}
