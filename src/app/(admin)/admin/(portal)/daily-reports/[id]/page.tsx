import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink, DangerZone } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { projectOptions } from "@/lib/admin/projects";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteDailyReport } from "../actions";
import { DailyReportForm } from "../DailyReportForm";

export const metadata: Metadata = { title: "Daily report" };

export default async function DailyReportPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: r }, { data: people }, projects] = await Promise.all([
    supabase.from("daily_reports").select("*, staff:staff(full_name)").eq("id", id).maybeSingle(),
    supabase.from("staff").select("id, full_name, status").order("full_name"),
    projectOptions(supabase),
  ]);
  if (!r) notFound();
  return (
    <>
      <BackLink href={`/admin/daily-reports?from=${r.report_date}&to=${r.report_date}`}>Daily Work Reports</BackLink>
      <PageHeader title={`${r.staff?.full_name ?? "Report"} · ${formatDate(r.report_date)}`} description="Edit the record for this day." />
      <div className="grid max-w-5xl gap-6 xl:grid-cols-[1fr_300px] [&>*]:min-w-0">
        <DailyReportForm people={(people ?? []).filter((p) => p.status === "active" || p.id === r.staff_id)} projects={projects} initial={{
          id: r.id, report_date: r.report_date, staff_id: r.staff_id, project_id: r.project_id ?? "", completed_work: r.completed_work,
          hours: r.hours == null ? "" : String(Number(r.hours)), pending_work: r.pending_work ?? "", notes: r.notes ?? "",
        }} />
        <div className="self-start"><DangerZone action={deleteDailyReport} id={id} noun="report" /></div>
      </div>
    </>
  );
}
