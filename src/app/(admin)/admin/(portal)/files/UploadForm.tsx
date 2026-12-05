"use client";

import { UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Alert, Button, cn, Field, Input, Select } from "@/components/admin/ui";
import { ACCEPT, fileType, formatBytes, KINDS, MAX_FILE_BYTES } from "@/lib/admin/file-types";
import { SUPABASE_PUBLISHABLE_KEY } from "@/lib/supabase/env";
import { abandonUpload, finishUpload, startUpload } from "./actions";

interface Props {
  /** Adding a new version of an existing file */
  assetId?: string;
  /** New file: pick project / task (optionally preset) */
  projects?: { id: string; code: string; name: string }[];
  tasks?: { id: string; title: string; project_id: string }[];
  presetProject?: string;
  presetTask?: string;
}

/** PUT the file to the signed upload URL, reporting progress (fetch can't). */
function put(url: string, file: File, onProgress: (pct: number) => void): Promise<boolean> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", fileType(file.name)?.mime ?? (file.type || "application/octet-stream"));
    xhr.setRequestHeader("x-upsert", "false");
    if (SUPABASE_PUBLISHABLE_KEY) xhr.setRequestHeader("apikey", SUPABASE_PUBLISHABLE_KEY);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.send(file);
  });
}

export function UploadForm({ assetId, projects = [], tasks = [], presetProject = "", presetTask = "" }: Props) {
  const router = useRouter();
  const [project, setProject] = useState(presetProject);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const projectTasks = useMemo(() => tasks.filter((t) => t.project_id === project), [tasks, project]);

  function pick(f: File | null) {
    setFieldErrors({});
    setError(null);
    if (f && !fileType(f.name)) setFieldErrors({ fileName: "Use AI, PSD, CDR, PDF, PNG, JPG or ZIP." });
    else if (f && f.size > MAX_FILE_BYTES) setFieldErrors({ fileName: `That file is ${formatBytes(f.size)}; the limit is 50 MB.` });
    setFile(f);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!file) { setFieldErrors({ fileName: "Choose a file." }); return; }
    if (Object.keys(fieldErrors).length) return;
    setError(null);
    setProgress(0);
    const start = await startUpload({
      assetId: assetId ?? "", projectId: assetId ? "" : String(fd.get("project_id") ?? ""), taskId: assetId ? "" : String(fd.get("task_id") ?? ""),
      title: String(fd.get("title") ?? ""), kind: String(fd.get("kind") ?? "draft"), fileName: file.name, fileSize: file.size,
    });
    if (!start.ok) { setProgress(null); setError(start.error); setFieldErrors(start.fieldErrors ?? {}); return; }

    const sent = await put(start.signedUrl, file, setProgress);
    const done = sent ? await finishUpload({ assetId: start.assetId, path: start.path, fileName: file.name }) : { ok: false as const, error: "The upload was interrupted. Check your connection and try again." };
    if (!done.ok) {
      if (start.created) await abandonUpload(start.assetId);
      setProgress(null);
      setError(done.error);
      return;
    }
    router.push(`/admin/files/${start.assetId}?notice=uploaded`);
    router.refresh();
  }

  const busy = progress !== null;
  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      {!assetId && (
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Project" htmlFor="project_id" error={fieldErrors.projectId}>
            <Select id="project_id" name="project_id" value={project} onChange={(e) => setProject(e.target.value)} required disabled={busy}>
              <option value="">Choose a project…</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
            </Select>
          </Field>
          <Field label="Task" htmlFor="task_id" hint="Optional" error={fieldErrors.taskId}>
            <Select id="task_id" name="task_id" defaultValue={presetTask} key={project} disabled={busy || !project}>
              <option value="">Whole project</option>
              {projectTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </Select>
          </Field>
          <Field label="Title" htmlFor="title" hint="Leave empty to use the file name, e.g. “Primary logo”." error={fieldErrors.title}>
            <Input id="title" name="title" maxLength={200} autoComplete="off" disabled={busy} />
          </Field>
          <Field label="Type" htmlFor="kind" error={fieldErrors.kind}>
            <Select id="kind" name="kind" defaultValue="draft" disabled={busy}>
              {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </Select>
          </Field>
        </div>
      )}

      <label htmlFor="file" className={cn("grid cursor-pointer place-items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition",
        fieldErrors.fileName ? "border-danger/50 bg-danger/5" : "border-line bg-paper hover:border-ink")}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) pick(e.dataTransfer.files[0] ?? null); }}>
        <UploadCloud aria-hidden className="size-7 text-muted" />
        <span className="text-sm font-semibold">{file ? `${file.name} · ${formatBytes(file.size)}` : "Choose a file or drop it here"}</span>
        <span className="text-xs text-muted">AI, PSD, CDR, PDF, PNG, JPG or ZIP · up to 50 MB</span>
        <input id="file" name="file" type="file" accept={ACCEPT} className="sr-only" disabled={busy} onChange={(e) => pick(e.target.files?.[0] ?? null)} />
      </label>
      {fieldErrors.fileName && <p className="-mt-3 text-[13px] text-danger" role="alert">{fieldErrors.fileName}</p>}

      {busy && (
        <div role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress" className="h-2 overflow-hidden rounded-full bg-ivory-deep">
          <div className="h-full bg-signal transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}
      <Button type="submit" disabled={busy} className="justify-self-start">{busy ? `Uploading… ${progress}%` : assetId ? "Upload new version" : "Upload"}</Button>
    </form>
  );
}
