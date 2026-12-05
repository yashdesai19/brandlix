import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/admin/common";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid, paiseToRupees } from "@/lib/admin/forms";
import { avatarUrls } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";
import { StaffForm } from "../../StaffForm";

export const metadata: Metadata = { title: "Edit person" };

export default async function EditStaffPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: s }, { data: all }] = await Promise.all([
    supabase.from("staff").select("*").eq("id", id).maybeSingle(),
    supabase.from("staff").select("skills"),
  ]);
  if (!s) notFound();
  const avatar = (await avatarUrls(supabase, [s.avatar_path])).get(s.avatar_path ?? "");
  const skills = [...new Set((all ?? []).flatMap((r) => r.skills))].sort();

  return (
    <>
      <BackLink href={`/admin/staff/${id}`}>{s.full_name}</BackLink>
      <PageHeader title={`Edit ${s.full_name}`} />
      <div className="max-w-3xl">
        <StaffForm skillSuggestions={skills} initial={{
          id: s.id, full_name: s.full_name, email: s.email ?? "", phone: s.phone ?? "", skills: s.skills.join(", "),
          work_type: s.work_type, rate_type: s.rate_type ?? "", agreed_rate_paise: paiseToRupees(s.agreed_rate_paise),
          joined_on: s.joined_on ?? "", status: s.status, notes: s.notes ?? "", avatarUrl: avatar ?? null,
        }} />
      </div>
    </>
  );
}
