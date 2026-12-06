import { Plus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, FilterBar, FilterSearch, FilterSelect, listHref, Pagination, redirectIfPastEnd, tdClass, TableHead } from "@/components/admin/common";
import { isOption, optionFor, RATE_TYPES, RECORD_STATUSES, WORK_TYPES } from "@/components/admin/status";
import { Badge, buttonStyles, Card, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { cleanSearch, parsePage } from "@/lib/admin/forms";
import { avatarUrls } from "@/lib/admin/staff";
import { formatINR } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Staff & Freelancers" };
const PAGE_SIZE = 25;

type Search = { q?: string; skill?: string; work_type?: string; status?: string; page?: string };

export default async function StaffPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin();
  const sp = await searchParams;
  const f = {
    q: cleanSearch(sp.q),
    skill: (sp.skill ?? "").trim().slice(0, 40),
    work_type: isOption(WORK_TYPES, sp.work_type) ? sp.work_type : undefined,
    status: isOption(RECORD_STATUSES, sp.status) ? sp.status : undefined,
    page: parsePage(sp.page),
  };
  const supabase = await createClient();

  let query = supabase.from("staff")
    .select("id, full_name, email, phone, avatar_path, skills, work_type, rate_type, agreed_rate_paise, status, project_assignees(count)", { count: "exact" });
  if (f.q) query = query.or(`full_name.ilike.%${f.q}%,email.ilike.%${f.q}%`);
  // the skill goes into an array literal: only a skill that actually exists is used as a filter
  const { data: allSkills } = await supabase.from("staff").select("skills");
  const skills = [...new Set((allSkills ?? []).flatMap((r) => r.skills))].sort((a, b) => a.localeCompare(b));
  if (!skills.includes(f.skill) || /[{}",\\]/.test(f.skill)) f.skill = "";
  if (f.skill) query = query.contains("skills", [f.skill]);
  if (f.work_type) query = query.eq("work_type", f.work_type);
  if (f.status) query = query.eq("status", f.status);
  const fromRow = (f.page - 1) * PAGE_SIZE;

  const list = await query.order("status").order("full_name").range(fromRow, fromRow + PAGE_SIZE - 1);
  redirectIfPastEnd(list.error, listHref("/admin/staff", { ...f, page: undefined }));
  const rows = list.data ?? [];
  const total = list.count ?? 0;
  const avatars = await avatarUrls(supabase, rows.map((r) => r.avatar_path));
  const filtered = !!(f.q || f.skill || f.work_type || f.status);
  const href = (page: number) => listHref("/admin/staff", { ...f, page: String(page) });

  return (
    <>
      <PageHeader eyebrow="Operations" title="Staff & Freelancers" description="Everyone who works on Brandlix projects: skills, rates, and what they're working on."
        actions={<Link href="/admin/staff/new" className={buttonStyles({ variant: "signal", size: "sm" })}><Plus aria-hidden className="size-4" /> Add person</Link>} />

      <FilterBar clearHref="/admin/staff" active={filtered}>
        <FilterSearch value={f.q} placeholder="Name or email" />
        <FilterSelect name="skill" label="Skill" value={f.skill} options={skills.map((s) => ({ value: s, label: s }))} allLabel="Any skill" />
        <FilterSelect name="work_type" label="Work type" value={f.work_type ?? ""} options={WORK_TYPES} />
        <FilterSelect name="status" label="Status" value={f.status ?? ""} options={RECORD_STATUSES} />
      </FilterBar>

      <Card className="overflow-hidden">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <TableHead columns={["Name", "Skills", "Work type", "Rate", "Projects", "Status"]} />
              <tbody className="divide-y divide-line">
                {rows.map((r) => {
                  const st = optionFor(RECORD_STATUSES, r.status);
                  const projects = r.project_assignees[0]?.count ?? 0;
                  return (
                    <tr key={r.id} className="group relative transition hover:bg-paper">
                      <td className={tdClass}>
                        <div className="flex items-center gap-3">
                          <Avatar name={r.full_name} url={r.avatar_path ? avatars.get(r.avatar_path) : null} />
                          <div className="min-w-0">
                            <Link href={`/admin/staff/${r.id}`} className="font-semibold after:absolute after:inset-0 group-hover:underline">{r.full_name}</Link>
                            <p className="truncate text-xs text-muted">{r.email ?? r.phone ?? "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className={`${tdClass} max-w-[240px] text-muted`}>{r.skills.join(", ") || "—"}</td>
                      <td className={tdClass}>{optionFor(WORK_TYPES, r.work_type).label}</td>
                      <td className={`${tdClass} whitespace-nowrap text-muted`}>{r.agreed_rate_paise != null ? `${formatINR(r.agreed_rate_paise)} ${r.rate_type ? optionFor(RATE_TYPES, r.rate_type).label.toLowerCase() : ""}` : "—"}</td>
                      <td className={`${tdClass} tabular-nums`}>{projects}</td>
                      <td className={tdClass}><Badge tone={st.tone}>{st.label}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Users />} title={filtered ? "Nobody matches these filters" : "No staff or freelancers yet"}>
            {filtered ? <Link href="/admin/staff" className="underline underline-offset-4">Clear filters</Link> : "Add the people who work on your projects to assign them work and track payments."}
          </EmptyState>
        )}
      </Card>
      <Pagination page={f.page} pages={Math.max(1, Math.ceil(total / PAGE_SIZE))} total={total} noun="people" href={href} />
    </>
  );
}
