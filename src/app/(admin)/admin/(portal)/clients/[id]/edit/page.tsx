import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { createClient } from "@/lib/supabase/server";
import { ClientForm } from "../../ClientForm";

export const metadata: Metadata = { title: "Edit client" };

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const { data: c } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  return (
    <>
      <BackLink href={`/admin/clients/${id}`}>{c.company_name}</BackLink>
      <PageHeader title={`Edit ${c.company_name}`} />
      <div className="max-w-3xl">
        <ClientForm initial={{ id: c.id, company_name: c.company_name, contact_person: c.contact_person ?? "", email: c.email ?? "", phone: c.phone ?? "", address: c.address ?? "", notes: c.notes ?? "" }} />
      </div>
    </>
  );
}
