import { FileCheck2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityCard, BackLink, DangerZone, DetailList } from "@/components/admin/common";
import { optionFor, TASK_PRIORITIES, TASK_STATUSES } from "@/components/admin/status";
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { projectOptions } from "@/lib/admin/projects";
import { staffOptions } from "@/lib/admin/staff";
import { formatDate, formatDateTime, humanize, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { Composer } from "../../messages/Composer";
import { MESSAGE_COLUMNS, MessageList, type MessageRow } from "../../messages/MessageList";
import { deleteTask } from "../actions";
import { TaskForm } from "../TaskForm";

export const metadata: Metadata = { title: "Task" };
const APPROVAL_TONE = { pending_review: "warning", approved: "success", revision_required: "danger" } as const;

export default async function TaskPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { notice } = await searchParams;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: t }, { data: assets }, projects] = await Promise.all([
    supabase.from("tasks").select("*, project:projects(id, code, name), task_assignees(staff_id)").eq("id", id).maybeSingle(),
    supabase.from("file_assets").select("id, title, kind").eq("task_id", id).order("created_at"),
    projectOptions(supabase),
  ]);
  if (!t) notFound();
  const assignees = t.task_assignees.map((a) => a.staff_id);
  const assetIds = (assets ?? []).map((a) => a.id);
  const [people, { data: versions }] = await Promise.all([
    staffOptions(supabase, assignees),
    assetIds.length
      ? supabase.from("file_version_status").select("id, asset_id, version, original_name, approval_status").in("asset_id", assetIds).order("version", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
  ]);
  const versionIds = (versions ?? []).map((v) => v.id).filter((v): v is string => !!v);
  const { data: comments } = await supabase.from("messages").select(MESSAGE_COLUMNS).eq("task_id", id).order("created_at");
  const { data: activity } = await supabase.from("activity_logs").select("id, summary, created_at, actor:profiles(full_name)")
    .in("entity_id", [id, ...versionIds]).order("created_at", { ascending: false }).limit(20);

  const today = istDay();
  const st = optionFor(TASK_STATUSES, t.status);
  const late = t.status !== "completed" && !!t.due_date && t.due_date < today;
  const latest = new Map<string, NonNullable<typeof versions>[number]>();
  for (const v of versions ?? []) if (v.asset_id && !latest.has(v.asset_id)) latest.set(v.asset_id, v);
  const KIND_ORDER = ["reference", "draft", "final"];
  const sortedAssets = [...(assets ?? [])].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));

  return (
    <>
      <BackLink href={t.project ? `/admin/projects/${t.project.id}` : "/admin/tasks"}>{t.project ? `${t.project.code} ${t.project.name}` : "Tasks"}</BackLink>
      {notice === "saved" && <Alert tone="success" className="mb-6">Saved.</Alert>}
      {notice === "team-failed" && <Alert tone="warning" className="mb-6">Task saved, but the assignees couldn&apos;t be updated. Try again.</Alert>}
      <PageHeader
        eyebrow={<span className="flex flex-wrap items-center gap-2">Task <Badge tone={st.tone}>{st.label}</Badge><Badge tone={optionFor(TASK_PRIORITIES, t.priority).tone}>{optionFor(TASK_PRIORITIES, t.priority).label}</Badge>{late && <Badge tone="danger">Overdue</Badge>}</span>}
        title={t.title} />

      <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <Card>
          <CardHeader title="Edit task" />
          <div className="p-5">
            <TaskForm projects={projects} people={people} cancelHref={t.project ? `/admin/projects/${t.project.id}` : "/admin/tasks"} initial={{
              id: t.id, project_id: t.project_id, title: t.title, description: t.description ?? "", priority: t.priority, status: t.status,
              due_date: t.due_date ?? "", feedback: t.feedback ?? "", assignees,
            }} />
          </div>
        </Card>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Summary" />
            <DetailList items={[
              ["Project", t.project && <Link href={`/admin/projects/${t.project.id}`} className="underline-offset-4 hover:underline">{t.project.code} · {t.project.name}</Link>],
              ["Due", t.due_date && <span className={late ? "font-semibold text-danger" : undefined}>{formatDate(t.due_date)}{late ? " · overdue" : ""}</span>],
              ["Revisions", String(t.revision_count)],
              ["Completed", t.completed_at && formatDateTime(t.completed_at)],
              ["Created", formatDateTime(t.created_at)],
            ]} />
          </Card>

          <Card>
            <CardHeader title="Reference & final files" action={<Link href={`/admin/files/new?task=${id}`} className="text-sm font-semibold underline-offset-4 hover:underline">Upload</Link>} />
            {assets?.length ? (
              <ul className="divide-y divide-line">
                {sortedAssets.map((a) => {
                  const v = latest.get(a.id);
                  return (
                    <li key={a.id}>
                      <Link href={`/admin/files/${a.id}`} className="flex items-center gap-3 px-5 py-3 text-sm transition hover:bg-paper">
                      <span className="min-w-0 flex-1"><span className="font-medium">{a.title}</span><span className="block truncate text-xs text-muted">{humanize(a.kind)}{v ? ` · v${v.version} · ${v.original_name}` : ""}</span></span>
                      {v?.approval_status && <Badge tone={APPROVAL_TONE[v.approval_status]}>{humanize(v.approval_status)}</Badge>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState icon={<FileCheck2 />} title="No files linked" />}
          </Card>

          <Card>
            <CardHeader title="Comments" description="Oldest first" />
            <MessageList messages={(comments ?? []) as unknown as MessageRow[]} showContext={false} empty="No comments yet." />
            <div className="border-t border-line p-5"><Composer taskId={id} placeholder="Add a comment…" /></div>
          </Card>
          <ActivityCard items={activity ?? []} title="History" />
          <DangerZone action={deleteTask} id={id} noun="task" />
        </div>
      </div>
    </>
  );
}
