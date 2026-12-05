import { ClipboardList, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar, FilterSelect, listHref } from "@/components/admin/common";
import { Alert, buttonStyles, Card, CardHeader, cn, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatHours } from "@/lib/admin/daily";
import { isUuid } from "@/lib/admin/forms";
import { addDays, isDay, weekStart } from "@/lib/admin/meetings";
import { projectOptions } from "@/lib/admin/projects";
import { formatDate, formatShortDate, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Daily Work Reports" };
const LIMIT = 2000;
const dayLabel = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

interface Report { id: string; report_date: string; staff_id: string; project_id: string | null; completed_work: string; hours: number | null; pending_work: string | null; notes: string | null }

export default async function DailyReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const today = istDay();
  const view = sp.view === "weekly" ? "weekly" : "daily";
  const staff = isUuid(sp.staff) ? sp.staff : undefined;
  const project = isUuid(sp.project) ? sp.project : undefined;
  let from = isDay(sp.from) ? sp.from : view === "weekly" ? addDays(weekStart(today), -21) : addDays(today, -6);
  let to = isDay(sp.to) ? sp.to : today;
  if (to < from) [from, to] = [to, from];
  const supabase = await createClient();

  let query = supabase.from("daily_reports").select("id, report_date, staff_id, project_id, completed_work, hours, pending_work, notes")
    .gte("report_date", from).lte("report_date", to);
  if (staff) query = query.eq("staff_id", staff);
  if (project) query = query.eq("project_id", project);
  const [{ data }, { data: people }, projects] = await Promise.all([
    query.order("report_date", { ascending: false }).order("created_at").limit(LIMIT),
    supabase.from("staff").select("id, full_name, status").order("full_name"),
    projectOptions(supabase),
  ]);
  const reports = (data ?? []) as Report[];
  const nameOf = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  const projectOf = new Map(projects.map((p) => [p.id, p]));

  // per person totals for the range
  const perPerson = new Map<string, { reports: number; hours: number; days: Set<string> }>();
  for (const r of reports) {
    const s = perPerson.get(r.staff_id) ?? { reports: 0, hours: 0, days: new Set<string>() };
    s.reports += 1; s.hours += Number(r.hours ?? 0); s.days.add(r.report_date);
    perPerson.set(r.staff_id, s);
  }
  const byDay = new Map<string, Report[]>();
  for (const r of reports) byDay.set(r.report_date, [...(byDay.get(r.report_date) ?? []), r]);
  // weekly: week (Monday) × person
  const weeks = new Map<string, Map<string, { days: Set<string>; hours: number; projects: Set<string> }>>();
  for (const r of reports) {
    const w = weekStart(r.report_date);
    const row = weeks.get(w) ?? new Map();
    const cell = row.get(r.staff_id) ?? { days: new Set<string>(), hours: 0, projects: new Set<string>() };
    cell.days.add(r.report_date); cell.hours += Number(r.hours ?? 0); if (r.project_id) cell.projects.add(r.project_id);
    row.set(r.staff_id, cell); weeks.set(w, row);
  }
  const totalHours = reports.reduce((s, r) => s + Number(r.hours ?? 0), 0);
  const base = { staff, project, from: isDay(sp.from) ? from : undefined, to: isDay(sp.to) ? to : undefined };

  return (
    <>
      <PageHeader eyebrow="Operations" title="Daily Work Reports" description="What each person completed and what's pending, day by day."
        actions={<Link href={listHref("/admin/daily-reports/new", { staff })} className={buttonStyles({ variant: "signal", size: "sm" })}><Plus aria-hidden className="size-4" /> Add report</Link>} />
      {sp.notice === "saved" && <Alert tone="success" className="mb-4">Report saved.</Alert>}
      {sp.notice === "deleted" && <Alert tone="success" className="mb-4">Report deleted.</Alert>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Summary" className="flex rounded-full bg-white p-1 ring-1 ring-line">
          {(["daily", "weekly"] as const).map((v) => (
            <Link key={v} href={listHref("/admin/daily-reports", { ...base, view: v === "weekly" ? "weekly" : undefined })} aria-current={view === v ? "page" : undefined}
              className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold transition", view === v ? "bg-ink text-ivory" : "text-muted hover:text-ink")}>
              {v === "daily" ? "Daily" : "Weekly summary"}
            </Link>
          ))}
        </nav>
        <p className="text-sm text-muted">{formatDate(from)} – {formatDate(to)} · {reports.length} report{reports.length === 1 ? "" : "s"} · {formatHours(totalHours)}</p>
      </div>

      <FilterBar clearHref={view === "weekly" ? "/admin/daily-reports?view=weekly" : "/admin/daily-reports"} active={!!(staff || project || sp.from || sp.to)}>
        {view === "weekly" && <input type="hidden" name="view" value="weekly" />}
        <FilterSelect name="staff" label="Person" value={staff ?? ""} options={(people ?? []).map((p) => ({ value: p.id, label: p.full_name }))} allLabel="Everyone" />
        <FilterSelect name="project" label="Project" value={project ?? ""} options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} />
        <label className="grid gap-1 text-xs font-semibold text-muted">From<input type="date" name="from" defaultValue={from} className="h-9 rounded-lg border border-line bg-white px-2.5 text-sm font-normal text-ink" /></label>
        <label className="grid gap-1 text-xs font-semibold text-muted">To<input type="date" name="to" defaultValue={to} className="h-9 rounded-lg border border-line bg-white px-2.5 text-sm font-normal text-ink" /></label>
      </FilterBar>

      {!reports.length ? (
        <Card><EmptyState icon={<ClipboardList />} title="No reports in this period"><Link href="/admin/daily-reports/new" className="underline underline-offset-4">Add today&apos;s first report</Link></EmptyState></Card>
      ) : view === "weekly" ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm" data-weekly>
              <thead className="border-b border-line bg-paper text-xs uppercase tracking-[0.08em] text-muted">
                <tr><th className="px-5 py-3 font-semibold">Week of</th><th className="px-5 py-3 font-semibold">Person</th><th className="px-5 py-3 text-right font-semibold">Days reported</th><th className="px-5 py-3 text-right font-semibold">Hours</th><th className="px-5 py-3 text-right font-semibold">Projects</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...weeks.entries()].sort(([a], [b]) => b.localeCompare(a)).flatMap(([w, row]) =>
                  [...row.entries()].sort(([a], [b]) => (nameOf.get(a) ?? "").localeCompare(nameOf.get(b) ?? "")).map(([sid, c], i) => (
                    <tr key={`${w}-${sid}`} data-week={w} data-person={sid}>
                      <td className="px-5 py-3 font-medium">{i === 0 ? `${formatShortDate(w)} – ${formatShortDate(addDays(w, 6))}` : ""}</td>
                      <td className="px-5 py-3"><Link href={listHref("/admin/daily-reports", { staff: sid, from: w, to: addDays(w, 6) })} className="hover:underline">{nameOf.get(sid) ?? "—"}</Link></td>
                      <td className="px-5 py-3 text-right tabular-nums">{c.days.size}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{formatHours(c.hours)}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{c.projects.size}</td>
                    </tr>
                  )))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_300px] [&>*]:min-w-0">
          <div className="grid content-start gap-4">
            {[...byDay.entries()].map(([day, list]) => (
              <Card key={day} data-day={day}>
                <CardHeader title={`${day === today ? "Today · " : ""}${dayLabel.format(new Date(`${day}T12:00:00Z`))}`}
                  description={`${list.length} report${list.length === 1 ? "" : "s"} · ${formatHours(list.reduce((s, r) => s + Number(r.hours ?? 0), 0))}`} />
                <ul className="divide-y divide-line">
                  {list.map((r) => {
                    const p = r.project_id ? projectOf.get(r.project_id) : undefined;
                    return (
                      <li key={r.id} className="grid gap-2 px-5 py-4 sm:grid-cols-[180px_1fr_auto]">
                        <div>
                          <p className="font-semibold">{nameOf.get(r.staff_id) ?? "—"}</p>
                          <p className="text-xs text-muted">{p ? `${p.code} · ${p.name}` : "No project"}</p>
                        </div>
                        <div className="min-w-0 text-sm">
                          <p className="whitespace-pre-wrap"><span className="font-semibold text-success">Done: </span>{r.completed_work}</p>
                          {r.pending_work && <p className="mt-1 whitespace-pre-wrap"><span className="font-semibold text-warning">Pending: </span>{r.pending_work}</p>}
                          {r.notes && <p className="mt-1 whitespace-pre-wrap text-muted">{r.notes}</p>}
                        </div>
                        <div className="flex items-start gap-3 sm:flex-col sm:items-end">
                          <span className="text-sm font-semibold tabular-nums">{formatHours(r.hours)}</span>
                          <Link href={`/admin/daily-reports/${r.id}`} className="text-xs font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">Edit</Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            ))}
          </div>
          <Card className="self-start">
            <CardHeader title="Per person" description="In this period" />
            <ul className="divide-y divide-line">
              {[...perPerson.entries()].sort(([, a], [, b]) => b.hours - a.hours).map(([sid, s]) => (
                <li key={sid} className="flex items-center gap-3 px-5 py-3 text-sm" data-person-summary={sid}>
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{nameOf.get(sid)}</span><span className="block text-xs text-muted">{s.days.size} day{s.days.size === 1 ? "" : "s"} reported</span></span>
                  <span className="font-semibold tabular-nums">{formatHours(s.hours)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
      {reports.length >= LIMIT && <p className="mt-3 text-xs text-muted">Showing the first {LIMIT} reports. Narrow the dates to see the rest.</p>}
    </>
  );
}
