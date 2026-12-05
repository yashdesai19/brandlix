"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import { passwordProblem } from "@/lib/admin/password";
import { createClient, createStatelessClient } from "@/lib/supabase/server";

export type SettingsState = { ok?: string; error?: string } | null;

export async function updateName(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const admin = await requireAdmin();
  const name = String(formData.get("full_name") ?? "").trim();
  if (!name || name.length > 120) return { error: "Enter a name of up to 120 characters." };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: name }).eq("id", admin.userId);
  if (error) return { error: "Couldn't save your name." };
  revalidatePath("/admin", "layout");
  return { ok: "Name saved." };
}

export async function changePassword(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const admin = await requireAdmin();
  const current = String(formData.get("current") ?? "");
  const password = String(formData.get("password") ?? "");
  const problem = passwordProblem(password, String(formData.get("confirm") ?? ""));
  if (!current) return { error: "Enter your current password." };
  if (problem) return { error: problem };

  // Check the current password on a separate client, so the signed-in session is untouched.
  const { error: wrong } = await createStatelessClient().auth.signInWithPassword({ email: admin.email, password: current });
  if (wrong) return { error: wrong.status === 429 ? "Too many attempts. Wait a few minutes." : "Your current password is incorrect." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.code === "same_password" ? "The new password must be different." : error.message };
  return { ok: "Password changed." };
}
