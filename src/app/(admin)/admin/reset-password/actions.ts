"use server";

import { redirect } from "next/navigation";
import { passwordProblem } from "@/lib/admin/password";
import { createClient } from "@/lib/supabase/server";

export type NewPasswordState = { error?: string } | null;

/** Second half of "forgot password": the email link signed the user in; now set the new password. */
export async function setNewPassword(_prev: NewPasswordState, formData: FormData): Promise<NewPasswordState> {
  const password = String(formData.get("password") ?? "");
  const problem = passwordProblem(password, String(formData.get("confirm") ?? ""));
  if (problem) return { error: problem };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login?error=link");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.code === "same_password" ? "Choose a password you haven't used here before." : error.message };
  redirect("/admin/dashboard?notice=password-updated");
}
