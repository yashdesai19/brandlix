import type { Metadata } from "next";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";
import { StaffForm } from "../StaffForm";

export const metadata: Metadata = { title: "Add person" };

export default async function NewStaffPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("staff").select("skills");
  const skills = [...new Set((data ?? []).flatMap((r) => r.skills))].sort();
  return (
    <>
      <BackLink href="/admin/staff">Staff &amp; Freelancers</BackLink>
      <PageHeader title="Add a person" description="A staff member or freelancer you assign work to." />
      <div className="max-w-3xl">
        <StaffForm skillSuggestions={skills} initial={{ full_name: "", email: "", phone: "", skills: "", work_type: "freelance", rate_type: "", agreed_rate_paise: "", joined_on: "", status: "active", notes: "" }} />
      </div>
    </>
  );
}
