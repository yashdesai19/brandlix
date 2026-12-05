import type { Metadata } from "next";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { staffOptions } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";
import { ProjectForm } from "../ProjectForm";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  await requireAdmin();
  const { client } = await searchParams;
  const supabase = await createClient();
  const [{ data: clients }, people] = await Promise.all([
    supabase.from("clients").select("id, company_name").order("company_name"),
    staffOptions(supabase),
  ]);
  return (
    <>
      <BackLink href="/admin/projects">Projects</BackLink>
      <PageHeader title="New project" description="The Project ID (like BLX-26-0007) is given automatically." />
      <div className="max-w-3xl">
        <ProjectForm clients={clients ?? []} people={people} initial={{
          client_id: isUuid(client) ? client : "", name: "", category: "logo_branding", status: "new", description: "",
          budget_paise: "", start_date: "", deadline: "", reference_links: "", notes: "", assignees: [],
        }} />
      </div>
    </>
  );
}
