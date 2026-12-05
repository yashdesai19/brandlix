import type { Metadata } from "next";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { projectOptions } from "@/lib/admin/projects";
import { istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { WorkEntryForm } from "../PaymentForms";

export const metadata: Metadata = { title: "Add work entry" };

export default async function NewWorkEntryPage({ searchParams }: { searchParams: Promise<{ staff?: string; project?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: people }, projects] = await Promise.all([
    supabase.from("staff").select("id, full_name, rate_type, agreed_rate_paise, status").order("full_name"),
    projectOptions(supabase),
  ]);
  const active = (people ?? []).filter((p) => p.status === "active" || p.id === sp.staff);
  const person = isUuid(sp.staff) ? active.find((p) => p.id === sp.staff) : undefined;
  return (
    <>
      <BackLink href={person ? `/admin/payments?staff=${person.id}` : "/admin/payments"}>{person ? `${person.full_name} · ledger` : "Payments"}</BackLink>
      <PageHeader title="Add work entry" description="The agreed work and its value. Record advances and payments against it afterwards." />
      <div className="max-w-3xl">
        <WorkEntryForm people={active} projects={projects} initial={{
          staff_id: person?.id ?? "", project_id: isUuid(sp.project) ? sp.project : "", description: "",
          rate_type: person?.rate_type ?? "per_design", rate_paise: person?.agreed_rate_paise != null ? String(person.agreed_rate_paise / 100) : "",
          quantity: "1", work_date: istDay(), notes: "",
        }} />
      </div>
    </>
  );
}
