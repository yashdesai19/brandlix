"use server";

import { redirect } from "next/navigation";
import { safeAdminPath } from "@/lib/admin/paths";
import { createClient } from "@/lib/supabase/server";

export type SignInState = { error?: string; email?: string } | null;

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeAdminPath(String(formData.get("next") ?? ""));
  if (!email || !password) return { error: "Enter your email and password.", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // One message for unknown email and wrong password, so the form doesn't reveal which accounts exist.
    return { error: error.status === 429 ? "Too many attempts. Wait a few minutes and try again." : "Email or password is incorrect.", email };
  }
  redirect(next); // the portal layout then checks that this account is an admin
}
