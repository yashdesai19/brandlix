import { Mail, Pencil, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityCard, Avatar, BackLink, DetailList } from "@/components/admin/common";
import { optionFor, PROJECT_STATUSES, RATE_TYPES, RECORD_STATUSES, TASK_STATUSES, WORK_TYPES } from "@/components/admin/status";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Alert, Badge, buttonStyles, Card, CardHeader, cn, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { avatarUrls } from "@/lib/admin/staff";
import { formatDate, formatINR, formatShortDate, humanize, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { setStaffStatus } from "../actions";

export const metadata: Metadata = { title: "Staff member" };

const PAY_TONE = { pending: "warning", partially_paid: "info", paid: "success" } as const;

export default async function StaffDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { notice } = await searchParams;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();

  const [{ data: s }, projects, tasks, entries, payouts, summary, activity] = await Promise.all([
    supabase.from("staff").select("*").eq("id", id).maybeSingle(),
    supabase.from("project_assignees").select("project:projects(id, code, name, status, deadline, client:clients(company_name))").eq("staff_id", id),
    supabase.from("task_assignees").select("task:tasks(id, title, status, due_date, completed_at, revision_count, project:projects(id, code))").eq("staff_id", id),
    supabase.from("work_entry_balances").select("id, description, work_date, gross_paise, paid_paise, balance_paise, payment_status, project_id").eq("staff_id", id).order("work_date", { ascending: false }).limit(50),
    supabase.from("payouts").select("id, amount_paise, paid_on, method, reference, entry:work_entries!inner(staff_id, description)").eq("entry.staff_id", id).order("paid_on", { ascending: false }).limit(50),
    supabase.from("staff_payment_summary").select("gross_paise, paid_paise, balance_paise").eq("staff_id", id).maybeSingle(),
    supabase.from("activity_logs").select("id, summary, created_at, actor:profiles(full_name)").eq("entity_type", "staff").eq("entity_id", id).order("created_at", { ascending: false }).limit(15),
  ]);
  if (!s) notFound();

  const avatar = (await avatarUrls(supabase, [s.avatar_path])).get(s.avatar_path ?? "");
  const today = istDay();
  const st = optionFor(RECORD_STATUSES, s.status);
  const projectList = (projects.data ?? []).map((r) => r.project).filter((p) => !!p)
    .sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed") || (a.deadline ?? "9").localeCompare(b.deadline ?? "9"));
  const taskList = (tasks.data ?? []).map((r) => r.task).filter((t) => !!t);
  const openTasks = taskList.filter((t) => t.status !== "completed").sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));
  const doneTasks = taskList.filter((t) => t.status === "completed").sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  const rate = s.agreed_rate_paise != null ? `${formatINR(s.agreed_rate_paise)}${s.rate_type ? ` ${optionFor(RATE_TYPES, s.rate_type).label.toLowerCase()}` : ""}` : null;

  return (
    <>
      <BackLink href="/admin/staff">Staff &amp; Freelancers</BackLink>
      {notice === "saved" && <Alert tone="success" className="mb-6">Saved.</Alert>}
      {notice === "avatar-failed" && <Alert tone="warning" className="mb-6">Details saved, but the profile image couldn&apos;t be uploaded. Try again from Edit.</Alert>}

      <div className="mb-8 flex flex-wrap items-center gap-5">
        <Avatar name={s.full_name} url={avatar} size={72} />
        <div className="min-w-0 flex-1">
          <PageHeader eyebrow={<span className="flex items-center gap-2">{optionFor(WORK_TYPES, s.work_type).label} <Badge tone={st.tone}>{st.label}</Badge></span>}
            title={s.full_name} description={s.skills.join(" · ") || undefined}
            actions={
              <>
                <Link href={`/admin/staff/${id}/edit`} className={buttonStyles({ variant: "outline", size: "sm" })}><Pencil aria-hidden className="size-4" /> Edit</Link>
                <form action={setStaffStatus}>
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="status" value={s.status === "active" ? "inactive" : "active"} />
                  <SubmitButton variant={s.status === "active" ? "ghost" : "signal"} size="sm" pendingLabel="Saving…">{s.status === "active" ? "Deactivate" : "Reactivate"}</SubmitButton>
                </form>
              </>
            } />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Open tasks", String(openTasks.length)],
          ["Completed tasks", String(doneTasks.length)],
          ["Paid so far", formatINR(summary.data?.paid_paise)],
          ["Balance owed", formatINR(summary.data?.balance_paise)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-5">
            <p className="text-[13px] font-medium text-muted">{label}</p>
            <p className="mt-2 font-display text-[28px] font-light leading-none tracking-[-0.03em]">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Assigned projects" />
            {projectList.length ? (
              <ul className="divide-y divide-line">
                {projectList.map((p) => {
                  const ps = optionFor(PROJECT_STATUSES, p.status);
                  const late = !!p.deadline && p.deadline < today && p.status !== "completed";
                  return (
                    <li key={p.id}>
                      <Link href={`/admin/projects/${p.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-paper">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-medium">{p.name}</p>
                          <p className="truncate text-xs text-muted">{p.code} · {p.client?.company_name}{p.deadline ? <> · <span className={cn(late && "font-semibold text-danger")}>due {formatShortDate(p.deadline)}</span></> : null}</p>
                        </div>
                        <Badge tone={ps.tone}>{ps.label}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="px-5 py-4 text-sm text-muted">Not assigned to any project yet.</p>}
          </Card>

          <Card>
            <CardHeader title="Tasks" description={`${openTasks.length} open · ${doneTasks.length} completed`} />
            {taskList.length ? (
              <ul className="divide-y divide-line">
                {[...openTasks, ...doneTasks.slice(0, 15)].map((t) => {
                  const ts = optionFor(TASK_STATUSES, t.status);
                  const late = !!t.due_date && t.due_date < today && t.status !== "completed";
                  return (
                    <li key={t.id}>
                      <Link href={`/admin/tasks/${t.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 transition hover:bg-paper">
                        <div className="min-w-[11rem] flex-1">
                          <p className="truncate text-sm font-medium">{t.title}</p>
                          <p className="truncate text-xs text-muted">{t.project?.code}
                            {t.status === "completed" && t.completed_at ? ` · completed ${formatShortDate(t.completed_at)}` : t.due_date ? ` · due ${formatShortDate(t.due_date)}` : ""}
                            {t.revision_count ? ` · ${t.revision_count} revision${t.revision_count === 1 ? "" : "s"}` : ""}</p>
                        </div>
                        {late && <Badge tone="danger">Overdue</Badge>}
                        <Badge tone={ts.tone}>{ts.label}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="px-5 py-4 text-sm text-muted">No tasks yet.</p>}
          </Card>

          <Card>
            <CardHeader title="Payment history" description="Agreed work and payments recorded for this person"
              action={<Link href={`/admin/payments?staff=${id}`} className="text-sm font-semibold underline-offset-4 hover:underline">Open ledger</Link>} />
            {entries.data?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="border-b border-line bg-paper text-xs uppercase tracking-[0.08em] text-muted">
                    <tr><th className="px-5 py-2.5 font-semibold">Work</th><th className="px-5 py-2.5 text-right font-semibold">Value</th><th className="px-5 py-2.5 text-right font-semibold">Paid</th><th className="px-5 py-2.5 text-right font-semibold">Balance</th><th className="px-5 py-2.5 font-semibold">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {entries.data.map((e) => (
                      <tr key={e.id}>
                        <td className="px-5 py-3"><Link href={`/admin/payments/${e.id}`} className="font-medium hover:underline">{e.description}</Link><p className="text-xs text-muted">{e.work_date ? formatDate(e.work_date) : ""}</p></td>
                        <td className="px-5 py-3 text-right tabular-nums">{formatINR(e.gross_paise)}</td>
                        <td className="px-5 py-3 text-right tabular-nums">{formatINR(e.paid_paise)}</td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatINR(e.balance_paise)}</td>
                        <td className="px-5 py-3">{e.payment_status && <Badge tone={PAY_TONE[e.payment_status]}>{humanize(e.payment_status)}</Badge>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="px-5 py-4 text-sm text-muted">No work or payments recorded yet.</p>}
            {!!payouts.data?.length && (
              <div className="border-t border-line px-5 py-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted">Payments made</p>
                <ul className="grid gap-1.5 text-sm">
                  {payouts.data.map((p) => (
                    <li key={p.id} className="flex flex-wrap gap-x-3">
                      <span className="w-24 shrink-0 text-muted">{formatShortDate(p.paid_on)}</span>
                      <span className="font-semibold tabular-nums">{formatINR(p.amount_paise)}</span>
                      <span className="text-muted">{humanize(p.method)}{p.reference ? ` · ${p.reference}` : ""} · {p.entry.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Details" />
            <DetailList items={[
              ["Email", s.email && <a href={`mailto:${s.email}`} className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline"><Mail aria-hidden className="size-3.5" />{s.email}</a>],
              ["Phone", s.phone && <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5"><Phone aria-hidden className="size-3.5" />{s.phone}</a>],
              ["Work type", optionFor(WORK_TYPES, s.work_type).label],
              ["Agreed rate", rate],
              ["Joined", s.joined_on && formatDate(s.joined_on)],
              ["Notes", s.notes && <span className="whitespace-pre-wrap">{s.notes}</span>],
            ]} />
          </Card>
          <ActivityCard items={activity.data ?? []} title="History" />
        </div>
      </div>
    </>
  );
}
