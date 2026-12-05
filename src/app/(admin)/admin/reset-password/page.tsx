import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, SetupNotice } from "@/components/admin/AuthShell";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  if (!isSupabaseConfigured) return <SetupNotice />;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login?error=link");
  return (
    <AuthShell title="Choose a new password" subtitle={`For ${user.email}.`}>
      <NewPasswordForm />
    </AuthShell>
  );
}
