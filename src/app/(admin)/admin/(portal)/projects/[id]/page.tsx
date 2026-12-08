import { CalendarDays, ExternalLink, FileCheck2, KanbanSquare, ListChecks, Pencil, Plus, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityCard, Avatar, BackLink, DangerZone, DetailList, PeopleList } from "@/components/admin/common";
import { optionFor, PROJECT_CATEGORIES, PROJECT_STATUSES, TASK_PRIORITIES, TASK_STATUSES } from "@/components/admin/status";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Alert, Badge, buttonStyles, Card, CardHeader, cn, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { formatDate, formatDateTime, formatINR, formatShortDate, humanize, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { Composer } from "../../messages/Composer";
import { MESSAGE_COLUMNS, MessageList, type MessageRow } from "../../messages/MessageList";
import { deleteProject, setProjectStatus } from "../actions";

export const metadata: Metadata = { title: "Project" };

const APPROVAL_TONE = { pending_review: "warning", approved: "success", revision_required: "danger" } as const;
const PAY_TONE = { pending: "warning", partially_paid: "info", paid: "success" } as const;

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { notice } = await searchParams;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();

  const [{ data: p }, { data: tasks }, { data: assets }, { data: meetings }, { data: work }] = await Promise.all([
    supabase.from("projects").select("*, client:clients(id, company_name, contact_person, email), project_assignees(role, staff:staff(id, full_name, status, work_type))").eq("id", id).maybeSingle(),
    supabase.from("tasks").select("id, title, status, priority, due_date, revision_count, task_assignees(staff:staff(id, full_name))").eq("project_id", id).order("status").order("position").order("created_at"),
    supabase.from("file_assets").select("id, title, kind, task_id, created_at").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("meetings").select("id, title, starts_at, meeting_url").eq("project_id", id).order("starts_at", { ascending: false }).limit(20),
    supabase.from("work_entry_balances").select("id, staff_id, description, work_date, gross_paise, paid_paise, balance_paise, payment_status").eq("project_id", id).order("work_date", { ascending: false }),
  ]);
  if (!p) notFound();

  const assetIds = (assets ?? []).map((a) => a.id);
  const taskIds = (tasks ?? []).map((t) => t.id);
  const payeeIds = [...new Set((work ?? []).map((w) => w.staff_id).filter((s): s is string => !!s))];
  const [{ data: versions }, { data: payees }] = await Promise.all([
    assetIds.length
      ? supabase.from("file_version_status").select("id, asset_id, version, original_name, approval_status, last_feedback, reviewed_at, created_at").in("asset_id", assetIds).order("version", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
    payeeIds.length ? supabase.from("staff").select("id, full_name").in("id", payeeIds) : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
  ]);
  // history of the project, its tasks, and its files' uploads / reviews (ids are unique across tables)
  const versionIds = (versions ?? []).map((v) => v.id).filter((v): v is string => !!v);
  const { data: messages } = await supabase.from("messages").select(MESSAGE_COLUMNS).eq("project_id", id).order("created_at", { ascending: false }).limit(30);
  const { data: activity } = await supabase.from("activity_logs").select("id, summary, created_at, actor:profiles(full_name)")
    .in("entity_id", [id, ...taskIds, ...versionIds].slice(0, 300)).order("created_at", { ascending: false }).limit(25);

  const today = istDay();
  const st = optionFor(PROJECT_STATUSES, p.status);
  const late = !!p.deadline && p.deadline < today && p.status !== "completed";
  const taskList = tasks ?? [];
  const done = taskList.filter((t) => t.status === "completed").length;
  const overdueTasks = taskList.filter((t) => t.status !== "completed" && !!t.due_date && t.due_date < today).length;
  const cost = (work ?? []).reduce((s, w) => s + (w.gross_paise ?? 0), 0);
  const owed = (work ?? []).reduce((s, w) => s + (w.balance_paise ?? 0), 0);
  const team = p.project_assignees.filter((a) => !!a.staff);
  const latestVersion = new Map<string, NonNullable<typeof versions>[number]>();
  for (const v of versions ?? []) if (v.asset_id && !latestVersion.has(v.asset_id)) latestVersion.set(v.asset_id, v);
  const payeeName = new Map((payees ?? []).map((s) => [s.id, s.full_name]));
  const taskTitle = new Map(taskList.map((t) => [t.id, t.title]));

  return (
    <>
      <BackLink href="/admin/projects">Projects</BackLink>
      {notice === "saved" && <Alert tone="success" className="mb-6">Saved.</Alert>}
      {notice === "task-deleted" && <Alert tone="success" className="mb-6">Task deleted.</Alert>}
      {notice === "file-deleted" && <Alert tone="success" className="mb-6">File deleted.</Alert>}
      {notice === "team-failed" && <Alert tone="warning" className="mb-6">Project saved, but the team couldn&apos;t be updated. Try again from Edit.</Alert>}
      {notice === "delete-blocked" && <Alert tone="danger" className="mb-6">This project has files or payment records, so it can&apos;t be deleted. Mark it Completed or On Hold instead.</Alert>}

      <PageHeader
        eyebrow={<span className="flex flex-wrap items-center gap-2">{p.code} <Badge tone={st.tone}>{st.label}</Badge>{late && <Badge tone="danger">Overdue</Badge>}</span>}
        title={p.name}
        description={`${p.client?.company_name ?? ""} · ${optionFor(PROJECT_CATEGORIES, p.category).label}`}
        actions={
          <>
            <Link href={`/admin/projects/${id}/edit`} className={buttonStyles({ variant: "outline", size: "sm" })}><Pencil aria-hidden className="size-4" /> Edit</Link>
            <Link href={`/admin/tasks/new?project=${id}`} className={buttonStyles({ variant: "signal", size: "sm" })}><Plus aria-hidden className="size-4" /> Add task</Link>
          </>
        } />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ["Tasks done", taskList.length ? `${done} / ${taskList.length}` : "—", overdueTasks ? `${overdueTasks} overdue` : "None overdue"],
          ["Deadline", p.deadline ? formatShortDate(p.deadline) : "—", p.start_date ? `Started ${formatShortDate(p.start_date)}` : "No start date"],
          ["Budget", p.budget_paise != null ? formatINR(p.budget_paise) : "—", "Agreed with the client"],
          ["Freelancer cost", formatINR(cost), owed ? `${formatINR(owed)} still to pay` : "Nothing outstanding"],
        ].map(([label, value, note], i) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-5">
            <p className="text-[13px] font-medium text-muted">{label}</p>
            <p className={cn("mt-2 font-display text-[28px] font-light leading-none tracking-[-0.03em]", i === 1 && late && "text-danger")}>{value}</p>
            <p className={cn("mt-2 text-xs text-stone", i === 0 && overdueTasks && "font-semibold text-danger")}>{note}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Tasks" description={`${taskList.length - done} open · ${done} completed`}
              action={
                <div className="flex gap-1.5">
                  <Link href={`/admin/tasks?project=${id}`} className={buttonStyles({ variant: "ghost", size: "sm" })} title="List view"><ListChecks aria-hidden className="size-4" /> List</Link>
                  <Link href={`/admin/tasks?view=kanban&project=${id}`} className={buttonStyles({ variant: "ghost", size: "sm" })} title="Kanban view"><KanbanSquare aria-hidden className="size-4" /> Board</Link>
                </div>
              } />
            {taskList.length ? (
              <ul className="divide-y divide-line">
                {taskList.map((t) => {
                  const ts = optionFor(TASK_STATUSES, t.status);
                  const tLate = t.status !== "completed" && !!t.due_date && t.due_date < today;
                  const pr = optionFor(TASK_PRIORITIES, t.priority);
                  return (
                    <li key={t.id}>
                      <Link href={`/admin/tasks/${t.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 transition hover:bg-paper">
                        <div className="min-w-[11rem] flex-1">
                          <p className={cn("truncate text-sm font-medium", t.status === "completed" && "text-muted line-through decoration-stone/50")}>{t.title}</p>
                          <p className="truncate text-xs text-muted">
                            {t.task_assignees.map((a) => a.staff?.full_name).filter(Boolean).join(", ") || "Unassigned"}
                            {t.due_date ? <> · <span className={cn(tLate && "font-semibold text-danger")}>due {formatShortDate(t.due_date)}</span></> : null}
                            {t.revision_count ? ` · ${t.revision_count} revision${t.revision_count === 1 ? "" : "s"}` : ""}
                          </p>
                        </div>
                        {(t.priority === "high" || t.priority === "urgent") && <Badge tone={pr.tone}>{pr.label}</Badge>}
                        {tLate && <Badge tone="danger">Overdue</Badge>}
                        <Badge tone={ts.tone}>{ts.label}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState icon={<ListChecks />} title="No tasks yet"><Link href={`/admin/tasks/new?project=${id}`} className="underline underline-offset-4">Add the first task</Link></EmptyState>}
          </Card>

          <Card>
            <CardHeader title="Files & approvals" description="Latest version of each file and its review status"
              action={<Link href={`/admin/files/new?project=${id}`} className="text-sm font-semibold underline-offset-4 hover:underline">Upload</Link>} />
            {assets?.length ? (
              <ul className="divide-y divide-line">
                {assets.map((a) => {
                  const v = latestVersion.get(a.id);
                  return (
                    <li key={a.id}>
                      <Link href={`/admin/files/${a.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 transition hover:bg-paper">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a.title} <span className="text-xs font-normal text-muted">· {humanize(a.kind)}</span></p>
                        <p className="truncate text-xs text-muted">
                          {v ? `v${v.version} · ${v.original_name}` : "No upload yet"}
                          {a.task_id && taskTitle.get(a.task_id) ? ` · ${taskTitle.get(a.task_id)}` : ""}
                          {v?.reviewed_at ? ` · reviewed ${formatShortDate(v.reviewed_at)}` : ""}
                        </p>
                        {v?.approval_status === "revision_required" && v.last_feedback && <p className="mt-1 text-xs text-danger">“{v.last_feedback}”</p>}
                      </div>
                      {v?.approval_status && <Badge tone={APPROVAL_TONE[v.approval_status]}>{humanize(v.approval_status)}</Badge>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState icon={<FileCheck2 />} title="No files yet"><Link href={`/admin/files/new?project=${id}`} className="underline underline-offset-4">Upload the first file</Link></EmptyState>}
          </Card>

          <Card>
            <CardHeader title="Payments" description="Freelancer work recorded against this project"
              action={<Link href={`/admin/payments/new?project=${id}`} className="text-sm font-semibold underline-offset-4 hover:underline">Add work</Link>} />
            {work?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="border-b border-line bg-paper text-xs uppercase tracking-[0.08em] text-muted">
                    <tr><th className="px-5 py-2.5 font-semibold">Work</th><th className="px-5 py-2.5 text-right font-semibold">Value</th><th className="px-5 py-2.5 text-right font-semibold">Paid</th><th className="px-5 py-2.5 text-right font-semibold">Balance</th><th className="px-5 py-2.5 font-semibold">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {work.map((w) => (
                      <tr key={w.id}>
                        <td className="px-5 py-3"><Link href={`/admin/payments/${w.id}`} className="font-medium hover:underline">{w.description}</Link><p className="text-xs text-muted">{(w.staff_id && payeeName.get(w.staff_id)) ?? ""}{w.work_date ? ` · ${formatDate(w.work_date)}` : ""}</p></td>
                        <td className="px-5 py-3 text-right tabular-nums">{formatINR(w.gross_paise)}</td>
                        <td className="px-5 py-3 text-right tabular-nums">{formatINR(w.paid_paise)}</td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatINR(w.balance_paise)}</td>
                        <td className="px-5 py-3">{w.payment_status && <Badge tone={PAY_TONE[w.payment_status]}>{humanize(w.payment_status)}</Badge>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyState icon={<Wallet />} title="No payment records yet" />}
          </Card>

          <Card>
            <CardHeader title="Notes & comments" description="Internal notes on this project, and comments on its tasks" />
            <div className="border-b border-line p-5"><Composer projectId={id} placeholder="Add a project note…" /></div>
            <MessageList messages={(messages ?? []) as unknown as MessageRow[]} showContext={false} empty="No notes yet." />
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Status" />
            <form action={setProjectStatus} className="flex flex-wrap items-center gap-2 p-5">
              <input type="hidden" name="id" value={id} />
              <label htmlFor="quick-status" className="sr-only">Project status</label>
              <select id="quick-status" name="status" defaultValue={p.status} className="h-9 flex-1 rounded-lg border border-line bg-white px-2.5 text-sm focus:border-ink focus:outline-none">
                {PROJECT_STATUSES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <SubmitButton size="sm" pendingLabel="Saving…">Update status</SubmitButton>
              {p.completed_at && <p className="w-full text-xs text-muted">Completed {formatDateTime(p.completed_at)}</p>}
            </form>
          </Card>

          <Card>
            <CardHeader title="Team" action={<Link href={`/admin/projects/${id}/edit`} className="text-sm font-semibold underline-offset-4 hover:underline">Change</Link>} />
            {team.length ? (
              <ul className="divide-y divide-line">
                {team.map((a) => (
                  <li key={a.staff!.id}>
                    <Link href={`/admin/staff/${a.staff!.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-paper">
                      <Avatar name={a.staff!.full_name} size={30} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{a.staff!.full_name}</span>
                      <span className="text-xs text-muted">{a.role ?? (a.staff!.work_type === "freelance" ? "Freelance" : "Staff")}{a.staff!.status === "inactive" ? " · inactive" : ""}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <div className="px-5 py-4 text-sm"><PeopleList people={[]} empty="Nobody assigned yet." /></div>}
          </Card>

          <Card>
            <CardHeader title="Overview" />
            <DetailList items={[
              ["Client", p.client && <Link href={`/admin/clients/${p.client.id}`} className="underline-offset-4 hover:underline">{p.client.company_name}</Link>],
              ["Contact", p.client?.contact_person],
              ["Start", p.start_date && formatDate(p.start_date)],
              ["Deadline", p.deadline && <span className={cn(late && "font-semibold text-danger")}>{formatDate(p.deadline)}</span>],
              ["Description", p.description && <span className="whitespace-pre-wrap">{p.description}</span>],
              ["References", p.reference_links.length > 0 && (
                <ul className="grid gap-1">
                  {p.reference_links.map((l) => (
                    <li key={l}><a href={l} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 break-all text-info underline-offset-4 hover:underline">{l.replace(/^https?:\/\//, "")}<ExternalLink aria-hidden className="size-3 shrink-0" /></a></li>
                  ))}
                </ul>
              )],
              ["Notes", p.notes && <span className="whitespace-pre-wrap">{p.notes}</span>],
            ]} />
          </Card>

          <Card>
            <CardHeader title="Meetings" action={<Link href={`/admin/meetings/new?project=${id}`} className="text-sm font-semibold underline-offset-4 hover:underline">Schedule</Link>} />
            {meetings?.length ? (
              <ul className="divide-y divide-line">
                {meetings.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <span className="min-w-0 flex-1"><span className="font-medium">{m.title}</span><span className="block text-xs text-muted">{formatDateTime(m.starts_at)}</span></span>
                    {m.meeting_url && <a href={m.meeting_url} target="_blank" rel="noopener noreferrer" className="font-semibold underline-offset-4 hover:underline">Link</a>}
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={<CalendarDays />} title="No meetings yet" />}
          </Card>

          <ActivityCard items={activity ?? []} />
          <DangerZone action={deleteProject} id={id} noun="project"
            blocked={assets?.length || work?.length ? "Projects with files or payment records can't be deleted. Mark it Completed or On Hold instead." : undefined}>
            {!assets?.length && !work?.length && taskList.length > 0 && <p className="text-sm text-muted">Its {taskList.length} task{taskList.length === 1 ? "" : "s"} will be deleted too.</p>}
          </DangerZone>
        </div>
      </div>
    </>
  );
}
