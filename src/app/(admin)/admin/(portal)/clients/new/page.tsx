import type { Metadata } from "next";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { ClientForm } from "../ClientForm";

export const metadata: Metadata = { title: "Add client" };

export default async function NewClientPage() {
  await requireAdmin();
  return (
    <>
      <BackLink href="/admin/clients">Clients</BackLink>
      <PageHeader title="Add a client" />
      <div className="max-w-3xl">
        <ClientForm initial={{ company_name: "", contact_person: "", email: "", phone: "", address: "", notes: "" }} />
      </div>
    </>
  );
}
