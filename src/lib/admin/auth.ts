import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export interface AdminSession {
  userId: string;
  email: string;
  fullName: string;
}

/**
 * The signed-in admin for this request, verified with the Auth server (getUser), or:
 * - null when nobody is signed in,
 * - "no-access" when the account exists but is not an active admin.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | "no-access" | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("full_name, role, active").eq("id", user.id).maybeSingle();
  if (!profile || profile.role !== "admin" || !profile.active) return "no-access";
  return { userId: user.id, email: user.email ?? "", fullName: profile.full_name || user.email || "Admin" };
});

/**
 * Call first in every admin page and every admin Server Action. Server Actions are public
 * endpoints, so each one must check for itself; row-level security is the second line of defence.
 */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (session === null) redirect("/admin/login");
  if (session === "no-access") redirect("/admin/auth/signout?error=no-access");
  return session;
}
