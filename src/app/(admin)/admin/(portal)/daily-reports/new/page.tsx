import type { Metadata } from "next";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { projectOptions } from "@/lib/admin/projects";
import { istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { DailyReportForm } from "../DailyReportForm";

export const metadata: Metadata = { title: "Add daily report" };

export default async function NewDailyReportPage({ searchParams }: { searchParams: Promise<{ staff?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: people }, projects] = await Promise.all([
    supabase.from("staff").select("id, full_name, status").order("full_name"),
    projectOptions(supabase),
  ]);
  return (
    <>
      <BackLink href="/admin/daily-reports">Daily Work Reports</BackLink>
      <PageHeader title="Add a daily report" />
      <div className="max-w-3xl">
        <DailyReportForm people={(people ?? []).filter((p) => p.status === "active" || p.id === sp.staff)} projects={projects} initial={{
          report_date: istDay(), staff_id: isUuid(sp.staff) ? sp.staff : "", project_id: "", completed_work: "", hours: "", pending_work: "", notes: "",
        }} />
      </div>
    </>
  );
}
