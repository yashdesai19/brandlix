import type { Metadata } from "next";
import { AuthShell, SetupNotice } from "@/components/admin/AuthShell";
import { Alert } from "@/components/admin/ui";
import { safeAdminPath } from "@/lib/admin/paths";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

const NOTICES: Record<string, { tone: "danger" | "success" | "info"; text: string }> = {
  "no-access": { tone: "danger", text: "This account doesn't have admin access. Ask the studio owner to grant it." },
  link: { tone: "danger", text: "That link has expired or was already used. Request a new one." },
  "signed-out": { tone: "info", text: "You have been signed out." },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; notice?: string }> }) {
  if (!isSupabaseConfigured) return <SetupNotice />;
  const { next, error, notice } = await searchParams;
  const message = NOTICES[error ?? notice ?? ""];
  return (
    <AuthShell title="Sign in" subtitle="Brandlix studio admin.">
      {message && <Alert tone={message.tone} className="mb-6">{message.text}</Alert>}
      <LoginForm next={safeAdminPath(next)} />
    </AuthShell>
  );
}
