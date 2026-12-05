import { ArrowUpRight, CalendarDays, Clock, Inbox, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { inquiryStatus } from "@/components/admin/status";
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader, cn } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatINR, formatShortDate, formatTime, istDay, istDayBounds, timeAgo } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const admin = await requireAdmin();
  const { notice } = await searchParams;
  const supabase = await createClient();
  const today = istDay();
  const { from, to } = istDayBounds(today);
  const weekAhead = istDay(7);

  const [staff, projects, tasks, payables, inquiries, meetings, deadlines, activity, latestInquiries] = await Promise.all([
    supabase.from("staff").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("projects").select("id", { count: "exact", head: true }).in("status", ["new", "in_progress", "review", "approved"]),
    supabase.from("tasks").select("id", { count: "exact", head: true }).neq("status", "completed"),
    supabase.from("work_entry_balances").select("balance_paise, staff_id").neq("payment_status", "paid"),
    supabase.from("inquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("meetings").select("id, title, starts_at, ends_at, meeting_url, project:projects(code, name)").gte("starts_at", from).lt("starts_at", to).order("starts_at"),
    supabase.from("tasks").select("id, title, due_date, status, priority, project:projects(code, name)").neq("status", "completed").not("due_date", "is", null).lte("due_date", weekAhead).order("due_date").limit(8),
    supabase.from("activity_logs").select("id, summary, action, created_at").order("created_at", { ascending: false }).limit(8),
    supabase.from("inquiries").select("id, name, company, services, status, created_at").order("created_at", { ascending: false }).limit(5),
  ]);

  const owed = (payables.data ?? []).reduce((sum, r) => sum + (r.balance_paise ?? 0), 0);
  const owedPeople = new Set((payables.data ?? []).map((r) => r.staff_id)).size;
  const firstName = admin.fullName.split(/\s+/)[0];

  const stats = [
    { label: "Total staff", value: String(staff.count ?? 0), note: "Active staff & freelancers" },
    { label: "Active projects", value: String(projects.count ?? 0), note: "New, in progress, in review or approved" },
    { label: "Pending tasks", value: String(tasks.count ?? 0), note: "Not completed yet" },
    { label: "Pending freelancer payments", value: formatINR(owed), note: owedPeople ? `Owed to ${owedPeople} ${owedPeople === 1 ? "person" : "people"}` : "Nothing outstanding" },
    { label: "New inquiries", value: String(inquiries.count ?? 0), note: "From the website", href: "/admin/inquiries?status=new" },
  ];

  return (
    <>
      <PageHeader eyebrow={new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" }).format(new Date())}
        title={`Good to see you, ${firstName}.`} description="What needs attention across the studio today." />

      {notice === "password-updated" && <Alert tone="success" className="mb-6">Your password has been updated.</Alert>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {stats.map((s) => {
          const body = (
            <>
              <p className="text-[13px] font-medium text-muted">{s.label}</p>
              <p className="mt-3 font-display text-[34px] font-light leading-none tracking-[-0.03em]">{s.value}</p>
              <p className="mt-2 text-xs text-stone">{s.note}</p>
            </>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="group relative rounded-2xl border border-line bg-white p-5 transition hover:border-ink">
              {body}<ArrowUpRight aria-hidden className="absolute right-4 top-4 size-4 text-stone transition group-hover:text-ink" />
            </Link>
          ) : (
            <div key={s.label} className="rounded-2xl border border-line bg-white p-5">{body}</div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_1fr] [&>*]:min-w-0">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Today's meetings" description={formatShortDate(today)} />
            {meetings.data?.length ? (
              <ul className="divide-y divide-line">
                {meetings.data.map((m) => (
                  <li key={m.id} className="flex items-center gap-4 px-5 py-3.5">
                    <div className="w-24 shrink-0 text-sm font-semibold tabular-nums">{formatTime(m.starts_at)}</div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{m.title}</p>
                      {m.project && <p className="truncate text-xs text-muted">{m.project.code} · {m.project.name}</p>}
                    </div>
                    {m.meeting_url && <a href={m.meeting_url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold underline-offset-4 hover:underline">Join</a>}
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={<CalendarDays />} title="No meetings today" />}
          </Card>

          <Card>
            <CardHeader title="Upcoming deadlines" description="Open tasks due in the next 7 days, and anything overdue"
              action={<Link href="/admin/tasks?due=overdue" className="text-sm font-semibold underline-offset-4 hover:underline">Overdue tasks</Link>} />
            {deadlines.data?.length ? (
              <ul className="divide-y divide-line">
                {deadlines.data.map((t) => {
                  const overdue = !!t.due_date && t.due_date < today;
                  return (
                    <li key={t.id}>
                      <Link href={`/admin/tasks/${t.id}`} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-paper">
                      <div className={cn("w-24 shrink-0 text-sm font-semibold tabular-nums", overdue && "text-danger")}>{t.due_date === today ? "Today" : formatShortDate(t.due_date!)}</div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">{t.title}</p>
                        {t.project && <p className="truncate text-xs text-muted">{t.project.code} · {t.project.name}</p>}
                      </div>
                      {overdue ? <Badge tone="danger">Overdue</Badge> : t.priority === "urgent" || t.priority === "high" ? <Badge tone="warning">{t.priority === "urgent" ? "Urgent" : "High"}</Badge> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState icon={<Clock />} title="Nothing due this week" />}
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Latest inquiries" action={<Link href="/admin/inquiries" className="text-sm font-semibold underline-offset-4 hover:underline">All inquiries</Link>} />
            {latestInquiries.data?.length ? (
              <ul className="divide-y divide-line">
                {latestInquiries.data.map((q) => {
                  const st = inquiryStatus(q.status);
                  return (
                    <li key={q.id}>
                      <Link href={`/admin/inquiries/${q.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-paper">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-medium">{q.name}{q.company ? <span className="text-muted"> · {q.company}</span> : null}</p>
                          <p className="truncate text-xs text-muted">{q.services.join(", ")} · {timeAgo(q.created_at)}</p>
                        </div>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState icon={<Inbox />} title="No inquiries yet">Briefs sent from the website&apos;s Contact page appear here.</EmptyState>}
          </Card>

          <Card>
            <CardHeader title="Recent activity" />
            {activity.data?.length ? (
              <ol className="px-5 py-2">
                {activity.data.map((a) => (
                  <li key={a.id} className="relative flex gap-3 py-2.5 pl-5 before:absolute before:left-[3px] before:top-[18px] before:size-[7px] before:rounded-full before:bg-signal">
                    <p className="min-w-0 flex-1 text-sm">{a.summary}</p>
                    <time dateTime={a.created_at} className="shrink-0 text-xs text-stone">{timeAgo(a.created_at)}</time>
                  </li>
                ))}
              </ol>
            ) : <EmptyState icon={<Sparkles />} title="No activity yet">Changes to projects, tasks, files and payments are logged here automatically.</EmptyState>}
          </Card>
        </div>
      </div>
    </>
  );
}
