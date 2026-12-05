import { Download, ExternalLink, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink, DangerZone } from "@/components/admin/common";
import { Alert, Badge, buttonStyles, Card, CardHeader, cn, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { approvalFor, BUCKET, fileType, formatBytes } from "@/lib/admin/files";
import { isUuid } from "@/lib/admin/forms";
import { formatDateTime, humanize } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteAsset } from "../actions";
import { UploadForm } from "../UploadForm";
import { AssetForm, ReviewForm } from "./ReviewForms";

export const metadata: Metadata = { title: "File" };

const NOTICES: Record<string, [string, "success" | "danger" | "warning"]> = {
  uploaded: ["Uploaded. The new version is pending review.", "success"],
  "delete-blocked": ["This file has been reviewed, so it's kept with its approval history.", "danger"],
  "delete-failed": ["Couldn't remove the file from storage. Nothing was deleted; try again.", "danger"],
};

export default async function FilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string; notice?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();

  const { data: asset } = await supabase.from("file_assets").select("id, title, kind, task_id, created_at, project:projects(id, code, name), task:tasks(id, title)").eq("id", id).maybeSingle();
  if (!asset) notFound();
  const [{ data: versions }, { data: projectTasks }] = await Promise.all([
    supabase.from("file_version_status").select("id, version, original_name, size_bytes, mime_type, storage_path, created_at, uploaded_by, approval_status").eq("asset_id", id).order("version", { ascending: false }),
    supabase.from("tasks").select("id, title").eq("project_id", asset.project!.id).order("created_at"),
  ]);
  const list = (versions ?? []).filter((v): v is typeof v & { id: string; storage_path: string } => !!v.id && !!v.storage_path);
  const versionIds = list.map((v) => v.id);
  const uploaderIds = [...new Set(list.map((v) => v.uploaded_by).filter((u): u is string => !!u))];
  const [{ data: events }, { data: uploaders }] = await Promise.all([
    versionIds.length
      ? supabase.from("approval_events").select("id, file_version_id, status, feedback, created_at, reviewer:profiles(full_name)").in("file_version_id", versionIds).order("id", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
    uploaderIds.length ? supabase.from("profiles").select("id, full_name").in("id", uploaderIds) : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
  ]);
  const uploaderName = new Map((uploaders ?? []).map((u) => [u.id, u.full_name]));
  const versionNo = new Map(list.map((v) => [v.id, v.version]));

  const latest = list[0];
  const selected = list.find((v) => v.id === sp.v) ?? latest;
  const type = selected ? fileType(selected.original_name ?? "") : null;
  // short-lived link for an inline image preview; PDFs open through the download route
  const preview = selected && type?.preview === "image"
    ? (await supabase.storage.from(BUCKET).createSignedUrl(selected.storage_path, 600)).data?.signedUrl
    : null;
  const status = approvalFor(latest?.approval_status);
  const notice = sp.notice ? NOTICES[sp.notice] : undefined;
  const reviewed = (events ?? []).length > 0;

  return (
    <>
      <BackLink href={`/admin/projects/${asset.project!.id}`}>{asset.project!.code} {asset.project!.name}</BackLink>
      {notice && <Alert tone={notice[1]} className="mb-6">{notice[0]}</Alert>}
      <PageHeader
        eyebrow={<span className="flex flex-wrap items-center gap-2">{humanize(asset.kind)} file {latest && <Badge tone={status.tone}>{status.label}</Badge>}</span>}
        title={asset.title}
        description={`${asset.project!.code} · ${asset.project!.name}${asset.task ? ` · ${asset.task.title}` : ""}`}
        actions={selected && <a href={`/admin/files/download/${selected.id}`} className={buttonStyles({ variant: "outline", size: "sm" })}><Download aria-hidden className="size-4" /> Download v{selected.version}</a>} />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title={selected ? `v${selected.version} · ${selected.original_name}` : "No upload yet"}
              description={selected ? `${type?.label ?? "File"} · ${formatBytes(selected.size_bytes)} · uploaded ${formatDateTime(selected.created_at!)}${selected.uploaded_by && uploaderName.get(selected.uploaded_by) ? ` by ${uploaderName.get(selected.uploaded_by)}` : ""}` : undefined} />
            <div className="grid min-h-48 place-items-center bg-paper p-5">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- 10-minute signed URL from private storage
                <img src={preview} alt={`Preview of ${selected!.original_name}`} className="max-h-[520px] w-auto max-w-full rounded-lg border border-line bg-white object-contain" />
              ) : selected && type?.preview === "pdf" ? (
                <a href={`/admin/files/download/${selected.id}?inline=1`} target="_blank" rel="noopener noreferrer" className={buttonStyles({ variant: "outline" })}><ExternalLink aria-hidden className="size-4" /> Open PDF preview</a>
              ) : (
                <div className="grid place-items-center gap-2 text-center text-sm text-muted">
                  <FileText aria-hidden className="size-8" />
                  {selected ? <>No preview for {type?.label ?? "this"} files. Download it to open in its design app.</> : "Upload the first version below."}
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Versions" description={`${list.length} upload${list.length === 1 ? "" : "s"}`} />
            {list.length ? (
              <ul className="divide-y divide-line">
                {list.map((v) => {
                  const st = approvalFor(v.approval_status);
                  return (
                    <li key={v.id} data-version={v.version} className={cn("flex flex-wrap items-center gap-3 px-5 py-3", v.id === selected?.id && "bg-ivory/50")}>
                      <span className="w-10 font-display text-lg font-semibold">v{v.version}</span>
                      <span className="min-w-0 flex-1">
                        <Link href={`/admin/files/${id}?v=${v.id}`} className="block truncate text-sm font-medium hover:underline">{v.original_name}</Link>
                        <span className="block text-xs text-muted">{formatBytes(v.size_bytes)} · {formatDateTime(v.created_at!)}{v.uploaded_by && uploaderName.get(v.uploaded_by) ? ` · ${uploaderName.get(v.uploaded_by)}` : ""}</span>
                      </span>
                      <Badge tone={st.tone}>{st.label}</Badge>
                      <a href={`/admin/files/download/${v.id}`} className="text-sm font-semibold underline-offset-4 hover:underline" aria-label={`Download version ${v.version}`}>Download</a>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="px-5 py-4 text-sm text-muted">No uploads yet.</p>}
          </Card>

          <Card>
            <CardHeader title="Review history" description="Every decision, with who made it and when. It can't be edited." />
            {events?.length ? (
              <ol className="divide-y divide-line">
                {events.map((e) => {
                  const st = approvalFor(e.status);
                  return (
                    <li key={e.id} className="px-5 py-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={st.tone}>{st.label}</Badge>
                        <span className="font-medium">v{versionNo.get(e.file_version_id)}</span>
                        <span className="text-muted">{e.reviewer?.full_name ? `by ${e.reviewer.full_name}` : ""}</span>
                        <time className="ml-auto text-xs text-stone" dateTime={e.created_at}>{formatDateTime(e.created_at)}</time>
                      </div>
                      {e.feedback && <p className="mt-1.5 whitespace-pre-wrap rounded-lg bg-paper px-3 py-2">{e.feedback}</p>}
                    </li>
                  );
                })}
              </ol>
            ) : <p className="px-5 py-4 text-sm text-muted">Not reviewed yet.</p>}
          </Card>
        </div>

        <div className="grid content-start gap-6">
          {latest && (
            <Card>
              <CardHeader title="Review" description={selected && selected.id !== latest.id ? `You're viewing v${selected.version}; reviews apply to the latest version (v${latest.version}).` : "Approve the latest version or ask for changes."} />
              <ReviewForm versionId={latest.id} version={latest.version!} hasTask={!!asset.task_id} />
            </Card>
          )}
          <Card>
            <CardHeader title="Upload a new version" description={latest ? `It becomes v${latest.version! + 1}, pending review.` : undefined} />
            <div className="p-5"><UploadForm assetId={id} /></div>
          </Card>
          <Card>
            <CardHeader title="Details" />
            <AssetForm id={id} title={asset.title} kind={asset.kind} taskId={asset.task_id ?? ""} tasks={projectTasks ?? []} />
          </Card>
          <DangerZone action={deleteAsset} id={id} noun="file"
            blocked={reviewed ? "Reviewed files are kept with their approval history." : undefined}>
            {!reviewed && <p className="text-sm text-muted">For a file uploaded by mistake: every version is removed from storage.</p>}
          </DangerZone>
        </div>
      </div>
    </>
  );
}
