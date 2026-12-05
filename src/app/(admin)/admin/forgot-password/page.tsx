import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, SetupNotice } from "@/components/admin/AuthShell";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  if (!isSupabaseConfigured) return <SetupNotice />;
  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a link to choose a new one.">
      <ForgotForm />
      <Link href="/admin/login" className="mt-6 inline-block text-sm text-muted underline-offset-4 hover:text-ink hover:underline">← Back to sign in</Link>
    </AuthShell>
  );
}
