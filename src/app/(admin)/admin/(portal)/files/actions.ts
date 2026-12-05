"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { assetEditSchema, assetFolder, BUCKET, extOf, fileType, uploadMetaSchema } from "@/lib/admin/files";
import { dbErrorMessage, fieldErrorsOf, formValues, invalid, isUuid, type FormState } from "@/lib/admin/forms";
import { createClient } from "@/lib/supabase/server";

export type StartResult =
  | { ok: true; assetId: string; path: string; signedUrl: string; created: boolean }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * Step 1 of an upload. Checks the details, creates the file record when it's a new one, and returns
 * a short-lived signed upload URL for exactly one storage path. The browser then sends the file
 * straight to the private bucket (Server Actions are limited to 1 MB; design files are larger).
 */
export async function startUpload(meta: { assetId: string; projectId: string; taskId: string; title: string; kind: string; fileName: string; fileSize: number }): Promise<StartResult> {
  await requireAdmin();
  const parsed = uploadMetaSchema.safeParse(meta);
  if (!parsed.success) return { ok: false, error: "Please check the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  const m = parsed.data;
  const supabase = await createClient();

  let assetId = m.assetId;
  let projectId: string;
  let created = false;
  if (assetId) {
    const { data: asset } = await supabase.from("file_assets").select("id, project_id").eq("id", assetId).maybeSingle();
    if (!asset) return { ok: false, error: "That file no longer exists. Reload the page." };
    projectId = asset.project_id;
  } else {
    projectId = m.projectId!;
    if (m.taskId) {
      const { data: task } = await supabase.from("tasks").select("project_id").eq("id", m.taskId).maybeSingle();
      if (task?.project_id !== projectId) return { ok: false, error: "Please check the highlighted fields.", fieldErrors: { taskId: "That task belongs to another project." } };
    }
    const title = m.title || m.fileName.replace(/\.[^.]+$/, "").slice(0, 200);
    const { data: asset, error } = await supabase.from("file_assets").insert({ project_id: projectId, task_id: m.taskId, title, kind: m.kind }).select("id").single();
    if (error || !asset) return { ok: false, error: dbErrorMessage(error, "Couldn't create the file record.") };
    assetId = asset.id;
    created = true;
  }

  const path = `${assetFolder(projectId, assetId)}${crypto.randomUUID()}.${extOf(m.fileName)}`;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    if (created) await supabase.from("file_assets").delete().eq("id", assetId);
    return { ok: false, error: "Couldn't prepare the upload. Try again." };
  }
  return { ok: true, assetId, path: data.path, signedUrl: data.signedUrl, created };
}

/** Step 2: the upload finished. The object is checked in storage before the version is recorded. */
export async function finishUpload(input: { assetId: string; path: string; fileName: string }): Promise<{ ok: true; assetId: string } | { ok: false; error: string }> {
  await requireAdmin();
  if (!isUuid(input.assetId) || typeof input.path !== "string" || typeof input.fileName !== "string") return { ok: false, error: "The upload couldn't be read." };
  const supabase = await createClient();
  const { data: asset } = await supabase.from("file_assets").select("id, project_id").eq("id", input.assetId).maybeSingle();
  if (!asset) return { ok: false, error: "That file no longer exists." };
  const folder = assetFolder(asset.project_id, asset.id);
  if (!input.path.startsWith(folder) || input.path.slice(folder.length).includes("/") || extOf(input.path) !== extOf(input.fileName)) {
    return { ok: false, error: "The upload couldn't be matched to this file." };
  }
  const { data: info, error: infoErr } = await supabase.storage.from(BUCKET).info(input.path);
  if (infoErr || !info) return { ok: false, error: "The upload didn't reach storage. Try again." };

  const type = fileType(input.fileName);
  const { error } = await supabase.from("file_versions").insert({
    asset_id: asset.id, storage_path: input.path, original_name: input.fileName.slice(0, 255),
    mime_type: type?.mime ?? info.contentType ?? null, size_bytes: info.size ?? 0,
  });
  if (error) {
    await supabase.storage.from(BUCKET).remove([input.path]);
    return { ok: false, error: dbErrorMessage(error, "Couldn't record the upload.") };
  }
  revalidatePath("/admin", "layout");
  return { ok: true, assetId: asset.id };
}

/** An upload that failed after a new file record was made: remove the empty record again. */
export async function abandonUpload(assetId: string): Promise<void> {
  await requireAdmin();
  if (!isUuid(assetId)) return;
  const supabase = await createClient();
  const { count } = await supabase.from("file_versions").select("id", { count: "exact", head: true }).eq("asset_id", assetId);
  if (count === 0) await supabase.from("file_assets").delete().eq("id", assetId);
}

/** Approve, ask for a revision (feedback required), or send back to review. Appends to the history. */
export async function reviewVersion(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd);
  const versionId = fd.get("version_id");
  const status = fd.get("status");
  const feedback = String(fd.get("feedback") ?? "").trim();
  if (!isUuid(versionId) || (status !== "approved" && status !== "revision_required" && status !== "pending_review")) {
    return { error: "Something was missing. Reload the page and try again.", values };
  }
  if (feedback.length > 5000) return { error: "Please check the highlighted fields.", fieldErrors: { feedback: "Feedback is limited to 5,000 characters." }, values };
  if (status === "revision_required" && !feedback) {
    return { error: "Please check the highlighted fields.", fieldErrors: { feedback: "Say what needs to change." }, values };
  }
  const supabase = await createClient();
  const { data: version } = await supabase.from("file_versions").select("id, asset:file_assets(id, task_id)").eq("id", versionId).maybeSingle();
  if (!version?.asset) return { error: "That version no longer exists.", values };

  const { error } = await supabase.from("approval_events").insert({ file_version_id: versionId, status, feedback: feedback || null });
  if (error) return { error: dbErrorMessage(error), values };

  // the linked task follows a revision request, so the designer sees it on the board
  let taskUpdated = false;
  if (status === "revision_required" && version.asset.task_id && fd.get("update_task") === "yes") {
    const { error: tErr } = await supabase.from("tasks").update({ status: "revision_required", feedback }).eq("id", version.asset.task_id);
    taskUpdated = !tErr;
  }
  revalidatePath("/admin", "layout");
  return { values: { reviewed: status, taskUpdated: taskUpdated ? "yes" : "" } };
}

export async function updateAsset(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd);
  const id = fd.get("id");
  if (!isUuid(id)) return { error: "Something was missing. Reload the page and try again.", values };
  const parsed = assetEditSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const supabase = await createClient();
  const { data: asset } = await supabase.from("file_assets").select("project_id").eq("id", id).maybeSingle();
  if (!asset) return { error: "That file no longer exists.", values };
  if (parsed.data.task_id) {
    const { data: task } = await supabase.from("tasks").select("project_id").eq("id", parsed.data.task_id).maybeSingle();
    if (task?.project_id !== asset.project_id) return { error: "Please check the highlighted fields.", fieldErrors: { task_id: "That task belongs to another project." }, values };
  }
  const { error } = await supabase.from("file_assets").update(parsed.data).eq("id", id);
  if (error) return { error: dbErrorMessage(error), values };
  revalidatePath("/admin", "layout");
  return { values: { ...values, saved: "yes" } };
}

/**
 * Removes a file uploaded by mistake (all its versions, from storage too). Files that have been
 * reviewed are kept: the approval history is permanent.
 */
export async function deleteAsset(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  if (!isUuid(id) || fd.get("confirm") !== "yes") return;
  const supabase = await createClient();
  const { data: asset } = await supabase.from("file_assets").select("project_id, file_versions(id, storage_path, approval_events(id))").eq("id", id).maybeSingle();
  if (!asset) redirect("/admin/files");
  if (asset.file_versions.some((v) => v.approval_events.length > 0)) redirect(`/admin/files/${id}?notice=delete-blocked`);
  // rows first: if storage cleanup then fails, the worst case is an unused object, never a record
  // pointing at a missing file
  const paths = asset.file_versions.map((v) => v.storage_path);
  const { error } = await supabase.from("file_assets").delete().eq("id", id);
  if (error) redirect(`/admin/files/${id}?notice=delete-failed`);
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
  revalidatePath("/admin", "layout");
  redirect(`/admin/projects/${asset.project_id}?notice=file-deleted`);
}
