import { FileCheck2, Upload } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar, FilterSearch, FilterSelect, listHref, Pagination, tdClass, TableHead } from "@/components/admin/common";
import { Badge, buttonStyles, Card, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { APPROVALS, fileType, formatBytes, KINDS } from "@/lib/admin/files";
import { cleanSearch, isUuid, parsePage } from "@/lib/admin/forms";
import { projectOptions } from "@/lib/admin/projects";
import { formatShortDate, humanize } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Files & Approvals" };
const PAGE_SIZE = 30;
const LOAD_LIMIT = 1000;

export default async function FilesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const f = {
    q: cleanSearch(sp.q),
    project: isUuid(sp.project) ? sp.project : undefined,
    kind: KINDS.find((k) => k.value === sp.kind)?.value,
    status: APPROVALS.find((a) => a.value === sp.status)?.value,
    page: parsePage(sp.page),
  };
  const supabase = await createClient();

  let query = supabase.from("file_assets").select("id, title, kind, created_at, project:projects(id, code, name), task:tasks(id, title)");
  if (f.q) query = query.ilike("title", `%${f.q}%`);
  if (f.project) query = query.eq("project_id", f.project);
  if (f.kind) query = query.eq("kind", f.kind);
  const [{ data: assets }, projects] = await Promise.all([query.order("created_at", { ascending: false }).limit(LOAD_LIMIT), projectOptions(supabase)]);

  // latest version of each file decides its approval status
  const ids = (assets ?? []).map((a) => a.id);
  const { data: versions } = ids.length
    ? await supabase.from("file_version_status").select("id, asset_id, version, original_name, size_bytes, created_at, approval_status").in("asset_id", ids).order("version", { ascending: false })
    : { data: [] };
  const latest = new Map<string, NonNullable<typeof versions>[number]>();
  for (const v of versions ?? []) if (v.asset_id && !latest.has(v.asset_id)) latest.set(v.asset_id, v);

  const rows = (assets ?? []).filter((a) => !f.status || latest.get(a.id)?.approval_status === f.status);
  const total = rows.length;
  const pageRows = rows.slice((f.page - 1) * PAGE_SIZE, f.page * PAGE_SIZE);
  const counts = Object.fromEntries(APPROVALS.map((a) => [a.value, (assets ?? []).filter((x) => latest.get(x.id)?.approval_status === a.value).length]));
  const filtered = !!(f.q || f.project || f.kind || f.status);

  return (
    <>
      <PageHeader eyebrow="Operations" title="Files & Approvals" description="Design files for every project, with versions and the review history. Files are private: every link expires after a minute."
        actions={<Link href={listHref("/admin/files/new", { project: f.project })} className={buttonStyles({ variant: "signal", size: "sm" })}><Upload aria-hidden className="size-4" /> Upload</Link>} />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {APPROVALS.map((a) => (
          <Link key={a.value} href={listHref("/admin/files", { project: f.project, kind: f.kind, q: f.q, status: f.status === a.value ? undefined : a.value })}
            aria-current={f.status === a.value ? "page" : undefined}
            className={`rounded-2xl border bg-white p-4 transition hover:border-ink ${f.status === a.value ? "border-ink" : "border-line"}`}>
            <p className="text-[13px] font-medium text-muted">{a.label}</p>
            <p className="mt-1 font-display text-[28px] font-light leading-none tracking-[-0.03em]">{counts[a.value]}</p>
          </Link>
        ))}
      </div>

      <FilterBar clearHref="/admin/files" active={filtered}>
        <FilterSearch value={f.q} placeholder="File title" />
        <FilterSelect name="project" label="Project" value={f.project ?? ""} options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} />
        <FilterSelect name="kind" label="Type" value={f.kind ?? ""} options={[...KINDS]} />
        <FilterSelect name="status" label="Approval" value={f.status ?? ""} options={[...APPROVALS]} />
      </FilterBar>

      <Card className="overflow-hidden">
        {pageRows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <TableHead columns={["File", "Project / task", "Latest version", "Uploaded", "Approval"]} />
              <tbody className="divide-y divide-line">
                {pageRows.map((a) => {
                  const v = latest.get(a.id);
                  const ap = APPROVALS.find((x) => x.value === v?.approval_status);
                  return (
                    <tr key={a.id} className="group relative transition hover:bg-paper">
                      <td className={tdClass}>
                        <Link href={`/admin/files/${a.id}`} className="font-semibold after:absolute after:inset-0 group-hover:underline">{a.title}</Link>
                        <p className="text-xs text-muted">{humanize(a.kind)}{v ? ` · ${fileType(v.original_name ?? "")?.label ?? ""}` : ""}</p>
                      </td>
                      <td className={`${tdClass} text-muted`}>{a.project?.code} · {a.project?.name}{a.task && <p className="text-xs">{a.task.title}</p>}</td>
                      <td className={`${tdClass} text-muted`}>{v ? <>v{v.version} <span className="text-xs">· {formatBytes(v.size_bytes)}</span></> : "No upload"}</td>
                      <td className={`${tdClass} whitespace-nowrap text-muted`}>{v?.created_at ? formatShortDate(v.created_at) : "—"}</td>
                      <td className={tdClass}>{ap ? <Badge tone={ap.tone}>{ap.label}</Badge> : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<FileCheck2 />} title={filtered ? "No files match" : "No files yet"}>
            {filtered ? <Link href="/admin/files" className="underline underline-offset-4">Clear filters</Link> : "Upload references, drafts and final designs to a project."}
          </EmptyState>
        )}
      </Card>
      <Pagination page={f.page} pages={Math.max(1, Math.ceil(total / PAGE_SIZE))} total={total} noun="files"
        href={(page) => listHref("/admin/files", { q: f.q, project: f.project, kind: f.kind, status: f.status, page })} />
    </>
  );
}
