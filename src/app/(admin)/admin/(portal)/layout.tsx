import type { ReactNode } from "react";
import { SetupNotice } from "@/components/admin/AuthShell";
import { Sidebar } from "@/components/admin/Sidebar";
import { requireAdmin } from "@/lib/admin/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** Every page inside the portal: admin-only, with the sidebar. */
export default async function PortalLayout({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured) return <SetupNotice />;
  const admin = await requireAdmin();
  const supabase = await createClient();
  const { count } = await supabase.from("inquiries").select("id", { count: "exact", head: true }).eq("status", "new");

  return (
    <div className="lg:flex">
      <Sidebar admin={{ name: admin.fullName, email: admin.email }} counts={{ newInquiries: count ?? 0 }} />
      <div className="min-w-0 flex-1">
        <main id="main" className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 lg:px-12 lg:py-12">{children}</main>
      </div>
    </div>
  );
}
