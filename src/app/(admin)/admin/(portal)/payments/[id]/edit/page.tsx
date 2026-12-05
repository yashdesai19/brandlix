import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid, paiseToRupees } from "@/lib/admin/forms";
import { projectOptions } from "@/lib/admin/projects";
import { createClient } from "@/lib/supabase/server";
import { WorkEntryForm } from "../../PaymentForms";

export const metadata: Metadata = { title: "Edit work entry" };

export default async function EditWorkEntryPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: e }, { data: people }, projects] = await Promise.all([
    supabase.from("work_entries").select("*").eq("id", id).maybeSingle(),
    supabase.from("staff").select("id, full_name, rate_type, agreed_rate_paise, status").order("full_name"),
    projectOptions(supabase),
  ]);
  if (!e) notFound();
  return (
    <>
      <BackLink href={`/admin/payments/${id}`}>{e.description}</BackLink>
      <PageHeader title="Edit work entry" />
      <div className="max-w-3xl">
        <WorkEntryForm people={(people ?? []).filter((p) => p.status === "active" || p.id === e.staff_id)} projects={projects} initial={{
          id: e.id, staff_id: e.staff_id, project_id: e.project_id ?? "", description: e.description, rate_type: e.rate_type,
          rate_paise: paiseToRupees(e.rate_paise), quantity: String(Number(e.quantity)), work_date: e.work_date, notes: e.notes ?? "",
        }} />
      </div>
    </>
  );
}
