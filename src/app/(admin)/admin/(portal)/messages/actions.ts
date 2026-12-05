"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { dbErrorMessage, formValues, invalid, isUuid, type FormState } from "@/lib/admin/forms";
import { createClient } from "@/lib/supabase/server";

const messageSchema = z.object({
  kind: z.enum(["note", "announcement", "comment"], { message: "Choose note or announcement." }),
  body: z.string().trim().min(1, "Write something first.").max(5000, "Messages are limited to 5,000 characters."),
  project_id: z.string().refine((v) => !v || isUuid(v), "Choose a project from the list.").transform((v) => v || null),
  task_id: z.string().refine((v) => !v || isUuid(v)).transform((v) => v || null),
  pinned: z.string().optional().transform((v) => v === "yes"),
}).refine((v) => v.kind !== "comment" || !!v.task_id, { path: ["body"], message: "A comment belongs to a task." });

/** Add a note, announcement or task comment. The author and time are set by the database. */
export async function postMessage(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd);
  const parsed = messageSchema.safeParse({ project_id: "", task_id: "", ...values });
  if (!parsed.success) return invalid(parsed.error, values);
  const m = parsed.data;
  const supabase = await createClient();
  let projectId = m.project_id;
  if (m.task_id) {
    // a task comment always carries its project, so it shows on the project page too
    const { data: task } = await supabase.from("tasks").select("project_id").eq("id", m.task_id).maybeSingle();
    if (!task) return { error: "That task no longer exists.", values };
    projectId = task.project_id;
  }
  const { error } = await supabase.from("messages").insert({ kind: m.kind, body: m.body, project_id: projectId, task_id: m.task_id, pinned: m.kind === "announcement" && m.pinned });
  if (error) return { error: dbErrorMessage(error), values };
  revalidatePath("/admin", "layout");
  // keep the context fields so the composer stays on the same project / task
  return { values: { posted: "yes", kind: m.kind === "comment" ? "comment" : m.kind, project_id: values.project_id ?? "", task_id: values.task_id ?? "" } };
}

export async function togglePin(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  if (!isUuid(id)) return;
  const supabase = await createClient();
  await supabase.from("messages").update({ pinned: fd.get("pinned") === "yes" }).eq("id", id);
  revalidatePath("/admin", "layout");
}

export async function deleteMessage(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  if (!isUuid(id) || fd.get("confirm") !== "yes") return;
  const supabase = await createClient();
  await supabase.from("messages").delete().eq("id", id);
  revalidatePath("/admin", "layout");
}
