"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type ResetRequestState = { sent?: boolean; error?: string } | null;

export async function requestReset(_prev: ResetRequestState, formData: FormData): Promise<ResetRequestState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };

  const site = process.env.NEXT_PUBLIC_SITE_URL || (await headers()).get("origin") || "";
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${site}/admin/auth/confirm?next=/admin/reset-password`,
  });
  if (error?.status === 429) return { error: "Too many requests. Wait a few minutes and try again." };
  // Same answer whether or not the address exists, so the form can't be used to discover accounts.
  return { sent: true };
}
