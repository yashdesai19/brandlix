import { Download, Plus, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar, FilterSearch, FilterSelect, listHref, Pagination, redirectIfPastEnd, tdClass, TableHead } from "@/components/admin/common";
import { optionFor, RATE_TYPES } from "@/components/admin/status";
import { Alert, Badge, buttonStyles, Card, CardHeader, cn, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { filteredEntries, parsePaymentFilters, PAYMENT_STATUSES, paymentStatus, type EntryRow, type PaymentFilters } from "@/lib/admin/payments";
import { projectOptions } from "@/lib/admin/projects";
import { formatDate, formatINR, formatShortDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Payments" };
const PAGE_SIZE = 30;

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const f = parsePaymentFilters(sp);
  const supabase = await createClient();
  const fromRow = (f.page - 1) * PAGE_SIZE;

  const [list, totals, people, projects, summary] = await Promise.all([
    filteredEntries(supabase, f, undefined, true).order("work_date", { ascending: false }).order("id").range(fromRow, fromRow + PAGE_SIZE - 1),
    filteredEntries(supabase, f, "gross_paise, paid_paise, balance_paise, staff_id").limit(10000),
    supabase.from("staff").select("id, full_name, work_type, status").order("full_name"),
    projectOptions(supabase),
    supabase.from("staff_payment_summary").select("staff_id, full_name, work_type, gross_paise, paid_paise, balance_paise").gt("gross_paise", 0).order("balance_paise", { ascending: false }).limit(12),
  ]);
  redirectIfPastEnd(list.error, listHref("/admin/payments", { staff: f.staff, project: f.project, status: f.status, from: f.from, to: f.to, q: f.q }));
  const rows = (list.data ?? []) as unknown as EntryRow[];
  const total = list.count ?? 0;
  const sums = ((totals.data ?? []) as unknown as Pick<EntryRow, "gross_paise" | "paid_paise" | "balance_paise" | "staff_id">[])
    .reduce((s, r) => ({ gross: s.gross + r.gross_paise, paid: s.paid + r.paid_paise, balance: s.balance + r.balance_paise }), { gross: 0, paid: 0, balance: 0 });
  const nameOf = new Map((people.data ?? []).map((p) => [p.id, p.full_name]));
  const projectOf = new Map(projects.map((p) => [p.id, p]));
  const person = f.staff ? (people.data ?? []).find((p) => p.id === f.staff) : undefined;
  const filtered = !!(f.staff || f.project || f.status || f.from || f.to || f.q);
  const current: Record<string, string | number | undefined> = { staff: f.staff, project: f.project, status: f.status, from: f.from, to: f.to, q: f.q };
  const exportHref = listHref("/admin/payments/export", current);

  return (
    <>
      <PageHeader eyebrow="Operations" title={person ? `${person.full_name} · ledger` : "Freelancer payments"}
        description="Agreed work, payments made and what's still owed. Tracking only: no money moves from here."
        actions={
          <>
            <a href={exportHref} className={buttonStyles({ variant: "outline", size: "sm" })}><Download aria-hidden className="size-4" /> Export CSV</a>
            <Link href={listHref("/admin/payments/new", { staff: f.staff, project: f.project })} className={buttonStyles({ variant: "signal", size: "sm" })}><Plus aria-hidden className="size-4" /> Add work entry</Link>
          </>
        } />
      {sp.notice === "deleted" && <Alert tone="success" className="mb-4">Work entry deleted.</Alert>}

      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        {[["Agreed work value", sums.gross], ["Paid", sums.paid], ["Balance owed", sums.balance]].map(([label, v]) => (
          <div key={label as string} className="rounded-2xl border border-line bg-white p-3 sm:p-5">
            <p className="text-[11px] font-medium text-muted sm:text-[13px]">{label}{filtered ? " (filtered)" : ""}</p>
            <p className={cn("mt-1.5 font-display text-lg sm:mt-2 sm:text-[30px] font-light leading-none tracking-[-0.03em]", label === "Balance owed" && (v as number) > 0 && "text-warning")} data-total={label}>{formatINR(v as number)}</p>
          </div>
        ))}
      </div>

      <FilterBar clearHref="/admin/payments" active={filtered}>
        <FilterSelect name="staff" label="Freelancer" value={f.staff ?? ""} options={(people.data ?? []).map((p) => ({ value: p.id, label: p.full_name }))} allLabel="Everyone" />
        <FilterSelect name="project" label="Project" value={f.project ?? ""} options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} />
        <FilterSelect name="status" label="Status" value={f.status ?? ""} options={PAYMENT_STATUSES} />
        <label className="grid gap-1 text-xs font-semibold text-muted">Work from<input type="date" name="from" defaultValue={f.from} className="h-9 rounded-lg border border-line bg-white px-2.5 text-sm font-normal text-ink" /></label>
        <label className="grid gap-1 text-xs font-semibold text-muted">to<input type="date" name="to" defaultValue={f.to} className="h-9 rounded-lg border border-line bg-white px-2.5 text-sm font-normal text-ink" /></label>
        <FilterSearch value={f.q} placeholder="Work description" />
      </FilterBar>

      <div className={cn("grid gap-6", !f.staff && "2xl:grid-cols-[1fr_320px]", "[&>*]:min-w-0")}>
        <div>
          <Card className="overflow-hidden">
            {rows.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] text-left text-sm">
                  <TableHead columns={["Work", "Person", "Rate × qty", "Value", "Paid", "Balance", "Status"]} />
                  <tbody className="divide-y divide-line">
                    {rows.map((r) => {
                      const st = paymentStatus(r.payment_status);
                      const proj = r.project_id ? projectOf.get(r.project_id) : undefined;
                      return (
                        <tr key={r.id} className="group relative transition hover:bg-paper">
                          <td className={tdClass}>
                            <Link href={`/admin/payments/${r.id}`} className="font-semibold after:absolute after:inset-0 group-hover:underline">{r.description}</Link>
                            <p className="text-xs text-muted">{formatDate(r.work_date)}{proj ? ` · ${proj.code}` : ""}</p>
                          </td>
                          <td className={`${tdClass} text-muted`}>{nameOf.get(r.staff_id) ?? "—"}</td>
                          <td className={`${tdClass} whitespace-nowrap text-muted`}>{formatINR(r.rate_paise)} × {Number(r.quantity)}<p className="text-xs">{optionFor(RATE_TYPES, r.rate_type).label}</p></td>
                          <td className={`${tdClass} tabular-nums`}>{formatINR(r.gross_paise)}</td>
                          <td className={`${tdClass} tabular-nums`}>{formatINR(r.paid_paise)}{r.last_paid_on && <p className="text-xs text-muted">last {formatShortDate(r.last_paid_on)}</p>}</td>
                          <td className={`${tdClass} font-semibold tabular-nums`}>{formatINR(r.balance_paise)}</td>
                          <td className={tdClass}><Badge tone={st.tone}>{st.label}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState icon={<Wallet />} title={filtered ? "Nothing matches these filters" : "No work recorded yet"}>
                {filtered ? <Link href="/admin/payments" className="underline underline-offset-4">Clear filters</Link> : "Add a work entry for each piece of agreed freelance work, then record payments against it."}
              </EmptyState>
            )}
          </Card>
          <Pagination page={f.page} pages={Math.max(1, Math.ceil(total / PAGE_SIZE))} total={total} noun="entries"
            href={(page) => listHref("/admin/payments", { ...current, page } as Record<string, string | number | undefined> & Partial<PaymentFilters>)} />
        </div>

        {!f.staff && (
          <Card className="self-start 2xl:max-w-none xl:max-w-xl">
            <CardHeader title="By person" description="Open a ledger" />
            {summary.data?.length ? (
              <ul className="divide-y divide-line">
                {summary.data.map((s) => (
                  <li key={s.staff_id}>
                    <Link href={`/admin/payments?staff=${s.staff_id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-paper">
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{s.full_name}</span><span className="block text-xs text-muted">Paid {formatINR(s.paid_paise)} of {formatINR(s.gross_paise)}</span></span>
                      <span className={cn("text-sm font-semibold tabular-nums", (s.balance_paise ?? 0) > 0 ? "text-warning" : "text-success")}>{(s.balance_paise ?? 0) > 0 ? formatINR(s.balance_paise) : "Settled"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="px-5 py-4 text-sm text-muted">No ledgers yet.</p>}
          </Card>
        )}
      </div>
    </>
  );
}
