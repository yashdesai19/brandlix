"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isOption, RECORD_STATUSES } from "@/components/admin/status";
import { requireAdmin } from "@/lib/admin/auth";
import { dbErrorMessage, formValues, invalid, isUuid, type FormState } from "@/lib/admin/forms";
import { AVATAR_MAX_BYTES, AVATAR_TYPES, BUCKET, staffSchema } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";

/** Create (no id) or edit (id) a staff member / freelancer, including the profile image. */
export async function saveStaff(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd);
  const rawId = fd.get("id");
  const editing = typeof rawId === "string" && rawId !== "";
  if (editing && !isUuid(rawId)) return { error: "Something was missing. Reload the page and try again.", values };

  const parsed = staffSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const avatar = fd.get("avatar");
  const hasAvatar = avatar instanceof File && avatar.size > 0;
  if (hasAvatar) {
    if (!AVATAR_TYPES[avatar.type]) return { error: "Please check the highlighted fields.", fieldErrors: { avatar: "Use a JPG, PNG or WebP image." }, values };
    if (avatar.size > AVATAR_MAX_BYTES) return { error: "Please check the highlighted fields.", fieldErrors: { avatar: "That image is too large (512 KB max). Try a smaller one." }, values };
  }

  const supabase = await createClient();
  let id: string;
  let oldPath: string | null = null;
  if (editing) {
    const { data: current, error } = await supabase.from("staff").update(parsed.data).eq("id", rawId).select("id, avatar_path").maybeSingle();
    if (error || !current) return { error: dbErrorMessage(error), values };
    id = current.id;
    oldPath = current.avatar_path;
  } else {
    const { data: created, error } = await supabase.from("staff").insert(parsed.data).select("id").single();
    if (error || !created) return { error: dbErrorMessage(error), values };
    id = created.id;
  }

  // profile image: replace, remove, or keep
  let avatarProblem = false;
  if (hasAvatar) {
    const path = `staff/${id}/avatar-${Date.now()}.${AVATAR_TYPES[avatar.type]}`;
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, avatar, { contentType: avatar.type, upsert: false });
    if (upErr) avatarProblem = true;
    else {
      await supabase.from("staff").update({ avatar_path: path }).eq("id", id);
      if (oldPath) await supabase.storage.from(BUCKET).remove([oldPath]);
    }
  } else if (fd.get("remove_avatar") === "yes" && oldPath) {
    await supabase.from("staff").update({ avatar_path: null }).eq("id", id);
    await supabase.storage.from(BUCKET).remove([oldPath]);
  }

  revalidatePath("/admin", "layout");
  redirect(`/admin/staff/${id}?notice=${avatarProblem ? "avatar-failed" : "saved"}`);
}

/** Deactivate / reactivate (people with history are never deleted: their projects and payments stay). */
export async function setStaffStatus(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  const status = fd.get("status");
  if (!isUuid(id) || !isOption(RECORD_STATUSES, status)) return;
  const supabase = await createClient();
  await supabase.from("staff").update({ status }).eq("id", id);
  revalidatePath("/admin", "layout");
}
