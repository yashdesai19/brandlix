import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BarList, ColumnChart, StatTile } from "@/components/admin/charts";
import { PrintButton } from "@/components/admin/PrintButton";
import { listHref } from "@/components/admin/common";
import { PROJECT_STATUSES } from "@/components/admin/status";
import { buttonStyles, Card, CardHeader, cn, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatHours } from "@/lib/admin/daily";
import { buildReport, parsePeriod, PRESETS, SERIES } from "@/lib/admin/reports";
import { formatDate, formatINR } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Performance Reports" };
const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const period = parsePeriod(sp);
  const supabase = await createClient();
  const r = await buildReport(supabase, period.from, period.to);
  const q = period.preset === "custom" ? { from: r.from, to: r.to } : { preset: period.preset };
  const exportHref = (type: string) => listHref("/admin/reports/export", { type, ...q });
  const active = r.projects.byStatus.new + r.projects.byStatus.in_progress + r.projects.byStatus.review + r.projects.byStatus.approved;
  const busiest = [...r.staff].sort((a, b) => b.openTasks - a.openTasks);

  return (
    <>
      <PageHeader eyebrow="Operations" title="Performance Reports" description={`${formatDate(r.from)} – ${formatDate(r.to)}. Project counts by status are as of today; everything else is for the period.`}
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <PrintButton label="Print / Save as PDF" />
            {["projects", "staff", "costs"].map((t) => (
              <a key={t} href={exportHref(t)} className={buttonStyles({ variant: "outline", size: "sm" })}><Download aria-hidden className="size-4" /> {t === "projects" ? "Projects" : t === "staff" ? "Workload" : "Costs"} CSV</a>
            ))}
          </div>
        } />

      <form className="mb-6 flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-white p-3 print:hidden" role="search" aria-label="Report period">
        <nav aria-label="Period" className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <Link key={p.value} href={listHref("/admin/reports", { preset: p.value === "this-month" ? undefined : p.value })} aria-current={period.preset === p.value ? "page" : undefined}
              className={cn("rounded-full px-3.5 py-1.5 text-sm font-medium transition", period.preset === p.value ? "bg-ink text-ivory" : "text-muted ring-1 ring-line hover:text-ink")}>{p.label}</Link>
          ))}
        </nav>
        <span className="mx-2 hidden h-8 w-px bg-line sm:block" />
        <label className="grid gap-1 text-xs font-semibold text-muted">From<input type="date" name="from" defaultValue={r.from} className="h-9 rounded-lg border border-line bg-white px-2.5 text-sm font-normal text-ink" /></label>
        <label className="grid gap-1 text-xs font-semibold text-muted">To<input type="date" name="to" defaultValue={r.to} className="h-9 rounded-lg border border-line bg-white px-2.5 text-sm font-normal text-ink" /></label>
        <button className={buttonStyles({ variant: period.preset === "custom" ? "primary" : "outline", size: "sm" })}>Custom range</button>
      </form>

      <h2 className="mb-3 font-display text-xl font-semibold tracking-tight">Projects</h2>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <StatTile label="New" value={String(r.projects.byStatus.new)} note="Not started yet" testId="projects-new" />
        <StatTile label="Active" value={String(active)} note="In progress, review or approved" testId="projects-active" />
        <StatTile label="Completed" value={String(r.projects.byStatus.completed)} note={`${r.projects.completed} in this period`} testId="projects-completed" />
        <StatTile label="On hold" value={String(r.projects.byStatus.on_hold)} testId="projects-on-hold" />
        <StatTile label="Overdue" value={String(r.projects.overdue)} note="Past deadline, not completed" tone={r.projects.overdue ? "danger" : undefined} testId="projects-overdue" />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <Card>
          <CardHeader title="Monthly trend" description="Projects started and completed, per month" />
          <div className="p-5">
            <ColumnChart label={`Projects created and completed per month, ${formatDate(r.from)} to ${formatDate(r.to)}`}
              categories={r.months.map((m) => ({ key: m.month, label: monthFmt.format(new Date(`${m.month}T12:00:00Z`)) }))}
              series={[
                { name: "Created", color: SERIES.primary, values: r.months.map((m) => m.projectsCreated) },
                { name: "Completed", color: SERIES.secondary, values: r.months.map((m) => m.projectsCompleted) },
              ]} />
          </div>
        </Card>
        <div className="grid content-start gap-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <StatTile label="Average completion time" testId="avg-completion"
              value={r.projects.avgCompletionDays === null ? "—" : `${r.projects.avgCompletionDays} days`}
              note={r.projects.completedSample ? `Start to completion, ${r.projects.completedSample} project${r.projects.completedSample === 1 ? "" : "s"} completed in the period` : "No projects completed in this period yet"} />
            <StatTile label="Tasks completed" value={String(r.tasks.completed)} note={`${r.tasks.open} open · ${r.tasks.overdue} overdue`} testId="tasks-completed" />
          </div>
          <Card>
            <CardHeader title="Projects by status" description="As of today" />
            <div className="p-5">
              <BarList label="Projects by status" color={SERIES.primary}
                items={PROJECT_STATUSES.map((s) => ({ key: s.value, label: s.label, value: r.projects.byStatus[s.value] ?? 0 }))} />
            </div>
          </Card>
        </div>
      </div>

      <h2 className="mb-3 mt-10 font-display text-xl font-semibold tracking-tight">People</h2>
      <div className="grid items-start gap-6 2xl:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
        <Card>
          <CardHeader title="Workload" description="Open tasks per person, today" />
          <div className="p-5">
            {busiest.length ? (
              <BarList label="Open tasks per person" color={SERIES.primary}
                items={busiest.slice(0, 10).map((s) => ({ key: s.id, label: s.name, value: s.openTasks, hint: s.overdueTasks ? `${s.overdueTasks} overdue` : undefined }))} />
            ) : <p className="text-sm text-muted">No staff yet.</p>}
          </div>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Staff & freelancers" description="Tasks completed and hours are for the period; balance is everything still owed" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm" data-staff-table>
              <thead className="border-b border-line bg-paper text-xs uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th className="px-5 py-3 font-semibold">Person</th>
                  <th className="px-3 py-3 text-right font-semibold">Projects</th>
                  <th className="px-3 py-3 text-right font-semibold">Open tasks</th>
                  <th className="px-3 py-3 text-right font-semibold">Completed</th>
                  <th className="px-3 py-3 text-right font-semibold">Hours</th>
                  <th className="px-3 py-3 text-right font-semibold">Work value</th>
                  <th className="px-3 py-3 text-right font-semibold">Paid</th>
                  <th className="px-5 py-3 text-right font-semibold">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {r.staff.map((s) => (
                  <tr key={s.id} data-person={s.id}>
                    <td className="px-5 py-3"><Link href={`/admin/staff/${s.id}`} className="font-medium hover:underline">{s.name}</Link><p className="text-xs text-muted">{s.workType === "freelance" ? "Freelance" : "Full-time"}{s.status === "inactive" ? " · inactive" : ""}</p></td>
                    <td className="px-3 py-3 text-right tabular-nums">{s.activeProjects}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{s.openTasks}{s.overdueTasks ? <span className="ml-1 text-xs font-semibold text-danger">({s.overdueTasks} late)</span> : null}</td>
                    <td className="px-3 py-3 text-right tabular-nums" data-col="completed">{s.completedTasks}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{s.hours ? formatHours(s.hours) : "—"}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatINR(s.grossPaise)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatINR(s.paidPaise)}</td>
                    <td className={cn("px-5 py-3 text-right font-semibold tabular-nums", s.balancePaise > 0 && "text-warning")} data-col="balance">{formatINR(s.balancePaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <h2 className="mb-3 mt-10 font-display text-xl font-semibold tracking-tight">Freelancer costs</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Work value in period" value={formatINR(r.costs.grossPaise)} note="Agreed work dated in the period" testId="cost-gross" />
        <StatTile label="Paid in period" value={formatINR(r.costs.paidPaise)} note="Payments dated in the period" testId="cost-paid" />
        <StatTile label="Pending balance" value={formatINR(r.costs.balancePaise)} note="Still owed today, all periods" tone={r.costs.balancePaise ? "warning" : undefined} testId="cost-balance" />
      </div>
    </>
  );
}
