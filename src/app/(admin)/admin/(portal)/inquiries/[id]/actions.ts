"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isInquiryStatus } from "@/components/admin/status";
import { requireAdmin } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type InquiryFormState = { ok?: boolean; error?: string } | null;

export async function updateInquiry(_prev: InquiryFormState, formData: FormData): Promise<InquiryFormState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = formData.get("status");
  const notes = String(formData.get("admin_notes") ?? "").trim();
  if (!UUID.test(id) || !isInquiryStatus(status)) return { error: "Something was missing. Reload the page and try again." };
  if (notes.length > 5000) return { error: "Notes are limited to 5,000 characters." };

  const supabase = await createClient();
  const { error } = await supabase.from("inquiries").update({ status, admin_notes: notes || null }).eq("id", id);
  if (error) return { error: "Couldn't save. Try again." };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function markSpam(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  await supabase.from("inquiries").update({ status: "spam" }).eq("id", id);
  revalidatePath("/admin", "layout");
}

export async function deleteInquiry(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id) || formData.get("confirm") !== "yes") return;
  const supabase = await createClient();
  await supabase.from("inquiries").delete().eq("id", id);
  revalidatePath("/admin", "layout");
  redirect("/admin/inquiries");
}
