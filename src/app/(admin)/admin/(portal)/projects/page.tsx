import { FolderKanban, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar, FilterSearch, FilterSelect, listHref, Pagination, redirectIfPastEnd, PeopleList, tdClass, TableHead } from "@/components/admin/common";
import { isOption, optionFor, PROJECT_CATEGORIES, PROJECT_STATUSES } from "@/components/admin/status";
import { Alert, Badge, buttonStyles, Card, cn, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { cleanSearch, isUuid, parsePage } from "@/lib/admin/forms";
import { formatShortDate, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Projects" };
const PAGE_SIZE = 25;

type Search = { q?: string; status?: string; category?: string; client?: string; due?: string; page?: string; notice?: string };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin();
  const sp = await searchParams;
  const f = {
    q: cleanSearch(sp.q),
    status: isOption(PROJECT_STATUSES, sp.status) ? sp.status : undefined,
    category: isOption(PROJECT_CATEGORIES, sp.category) ? sp.category : undefined,
    client: isUuid(sp.client) ? sp.client : undefined,
    due: sp.due === "overdue" ? "overdue" : undefined,
    page: parsePage(sp.page),
  };
  const today = istDay();
  const supabase = await createClient();

  let query = supabase.from("projects")
    .select("id, code, name, category, status, deadline, client:clients(id, company_name), project_assignees(staff:staff(id, full_name)), tasks(status)", { count: "exact" });
  if (f.q) query = query.or(`name.ilike.%${f.q}%,code.ilike.%${f.q}%`);
  if (f.status) query = query.eq("status", f.status);
  if (f.category) query = query.eq("category", f.category);
  if (f.client) query = query.eq("client_id", f.client);
  if (f.due) query = query.lt("deadline", today).neq("status", "completed");
  const fromRow = (f.page - 1) * PAGE_SIZE;

  const [{ data, count, error }, { data: clients }] = await Promise.all([
    query.order("created_at", { ascending: false }).range(fromRow, fromRow + PAGE_SIZE - 1),
    supabase.from("clients").select("id, company_name").order("company_name"),
  ]);
  redirectIfPastEnd(error, listHref("/admin/projects", { q: f.q, status: f.status, category: f.category, client: f.client, due: f.due }));
  const rows = data ?? [];
  const total = count ?? 0;
  const filtered = !!(f.q || f.status || f.category || f.client || f.due);

  return (
    <>
      <PageHeader eyebrow="Operations" title="Projects" description="Every client project, its team, deadline and progress."
        actions={<Link href="/admin/projects/new" className={buttonStyles({ variant: "signal", size: "sm" })}><Plus aria-hidden className="size-4" /> New project</Link>} />
      {sp.notice === "deleted" && <Alert tone="success" className="mb-4">Project deleted.</Alert>}

      <FilterBar clearHref="/admin/projects" active={filtered}>
        <FilterSearch value={f.q} placeholder="Project name or ID" />
        <FilterSelect name="status" label="Status" value={f.status ?? ""} options={PROJECT_STATUSES} />
        <FilterSelect name="category" label="Category" value={f.category ?? ""} options={PROJECT_CATEGORIES} />
        <FilterSelect name="client" label="Client" value={f.client ?? ""} options={(clients ?? []).map((c) => ({ value: c.id, label: c.company_name }))} />
        <FilterSelect name="due" label="Deadline" value={f.due ?? ""} options={[{ value: "overdue", label: "Overdue" }]} allLabel="Any" />
      </FilterBar>

      <Card className="overflow-hidden">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <TableHead columns={["Project", "Client", "Team", "Deadline", "Tasks", "Status"]} />
              <tbody className="divide-y divide-line">
                {rows.map((p) => {
                  const st = optionFor(PROJECT_STATUSES, p.status);
                  const late = !!p.deadline && p.deadline < today && p.status !== "completed";
                  const done = p.tasks.filter((t) => t.status === "completed").length;
                  const people = p.project_assignees.map((a) => a.staff).filter((s) => !!s);
                  return (
                    <tr key={p.id} className="group relative transition hover:bg-paper">
                      <td className={tdClass}>
                        <Link href={`/admin/projects/${p.id}`} className="font-semibold after:absolute after:inset-0 group-hover:underline">{p.name}</Link>
                        <p className="text-xs text-muted">{p.code} · {optionFor(PROJECT_CATEGORIES, p.category).label}</p>
                      </td>
                      <td className={`${tdClass} text-muted`}>{p.client?.company_name}</td>
                      <td className={`${tdClass} max-w-[220px]`}><PeopleList people={people} /></td>
                      <td className={cn(tdClass, "whitespace-nowrap", late ? "font-semibold text-danger" : "text-muted")}>
                        {p.deadline ? formatShortDate(p.deadline) : "—"}{late && <span className="ml-2"><Badge tone="danger">Overdue</Badge></span>}
                      </td>
                      <td className={`${tdClass} whitespace-nowrap`}>
                        {p.tasks.length ? (
                          <span className="flex items-center gap-2">
                            <span className="h-1.5 w-16 overflow-hidden rounded-full bg-ivory-deep"><span className="block h-full bg-success" style={{ width: `${Math.round((done / p.tasks.length) * 100)}%` }} /></span>
                            <span className="tabular-nums text-muted">{done}/{p.tasks.length}</span>
                          </span>
                        ) : <span className="text-stone">—</span>}
                      </td>
                      <td className={tdClass}><Badge tone={st.tone}>{st.label}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<FolderKanban />} title={filtered ? "No projects match" : "No projects yet"}>
            {filtered ? <Link href="/admin/projects" className="underline underline-offset-4">Clear filters</Link> : "Create a project for a client, then assign designers and tasks."}
          </EmptyState>
        )}
      </Card>
      <Pagination page={f.page} pages={Math.max(1, Math.ceil(total / PAGE_SIZE))} total={total} noun="projects"
        href={(page) => listHref("/admin/projects", { q: f.q, status: f.status, category: f.category, client: f.client, due: f.due, page })} />
    </>
  );
}
