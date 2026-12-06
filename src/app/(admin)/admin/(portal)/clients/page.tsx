import { Building2, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar, FilterSearch, listHref, Pagination, redirectIfPastEnd, tdClass, TableHead } from "@/components/admin/common";
import { Alert, buttonStyles, Card, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { cleanSearch, parsePage } from "@/lib/admin/forms";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Clients" };
const PAGE_SIZE = 25;
const OPEN = new Set(["new", "in_progress", "review", "approved", "on_hold"]);

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; notice?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const f = { q: cleanSearch(sp.q), page: parsePage(sp.page) };
  const supabase = await createClient();

  let query = supabase.from("clients").select("id, company_name, contact_person, email, phone, created_at, projects(status)", { count: "exact" });
  if (f.q) query = query.or(`company_name.ilike.%${f.q}%,contact_person.ilike.%${f.q}%,email.ilike.%${f.q}%`);
  const fromRow = (f.page - 1) * PAGE_SIZE;
  const { data, count, error } = await query.order("company_name").range(fromRow, fromRow + PAGE_SIZE - 1);
  redirectIfPastEnd(error, listHref("/admin/clients", { q: f.q }));
  const rows = data ?? [];
  const total = count ?? 0;

  return (
    <>
      <PageHeader eyebrow="Operations" title="Clients" description="Companies and people you design for, with every project linked to them."
        actions={<Link href="/admin/clients/new" className={buttonStyles({ variant: "signal", size: "sm" })}><Plus aria-hidden className="size-4" /> Add client</Link>} />
      {sp.notice === "deleted" && <Alert tone="success" className="mb-4">Client deleted.</Alert>}

      <FilterBar clearHref="/admin/clients" active={!!f.q}>
        <FilterSearch value={f.q} placeholder="Company, contact or email" />
      </FilterBar>

      <Card className="overflow-hidden">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <TableHead columns={["Client", "Contact", "Projects", "Added"]} />
              <tbody className="divide-y divide-line">
                {rows.map((r) => {
                  const open = r.projects.filter((p) => OPEN.has(p.status)).length;
                  return (
                    <tr key={r.id} className="group relative transition hover:bg-paper">
                      <td className={tdClass}>
                        <Link href={`/admin/clients/${r.id}`} className="font-semibold after:absolute after:inset-0 group-hover:underline">{r.company_name}</Link>
                      </td>
                      <td className={`${tdClass} text-muted`}>
                        {r.contact_person ?? "—"}
                        {(r.email || r.phone) && <p className="text-xs">{r.email ?? r.phone}</p>}
                      </td>
                      <td className={`${tdClass} tabular-nums`}>{r.projects.length}{open ? <span className="text-muted"> · {open} open</span> : null}</td>
                      <td className={`${tdClass} whitespace-nowrap text-muted`}>{formatDate(r.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Building2 />} title={f.q ? "No clients match" : "No clients yet"}>
            {f.q ? <Link href="/admin/clients" className="underline underline-offset-4">Clear search</Link> : "Add a client before creating their first project."}
          </EmptyState>
        )}
      </Card>
      <Pagination page={f.page} pages={Math.max(1, Math.ceil(total / PAGE_SIZE))} total={total} noun="clients" href={(page) => listHref("/admin/clients", { q: f.q, page })} />
    </>
  );
}
