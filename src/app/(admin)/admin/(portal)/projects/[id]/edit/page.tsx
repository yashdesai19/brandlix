import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid, paiseToRupees } from "@/lib/admin/forms";
import { staffOptions } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";
import { ProjectForm } from "../../ProjectForm";

export const metadata: Metadata = { title: "Edit project" };

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: p }, { data: clients }] = await Promise.all([
    supabase.from("projects").select("*, project_assignees(staff_id)").eq("id", id).maybeSingle(),
    supabase.from("clients").select("id, company_name").order("company_name"),
  ]);
  if (!p) notFound();
  const assignees = p.project_assignees.map((a) => a.staff_id);
  const people = await staffOptions(supabase, assignees);

  return (
    <>
      <BackLink href={`/admin/projects/${id}`}>{p.code} {p.name}</BackLink>
      <PageHeader eyebrow={p.code} title={`Edit ${p.name}`} />
      <div className="max-w-3xl">
        <ProjectForm clients={clients ?? []} people={people} initial={{
          id: p.id, code: p.code, client_id: p.client_id, name: p.name, category: p.category, status: p.status,
          description: p.description ?? "", budget_paise: paiseToRupees(p.budget_paise), start_date: p.start_date ?? "",
          deadline: p.deadline ?? "", reference_links: p.reference_links.join("\n"), notes: p.notes ?? "", assignees,
        }} />
      </div>
    </>
  );
}
