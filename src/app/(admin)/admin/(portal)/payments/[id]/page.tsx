import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityCard, BackLink, DangerZone, DetailList } from "@/components/admin/common";
import { optionFor, RATE_TYPES } from "@/components/admin/status";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Alert, Badge, buttonStyles, Card, CardHeader, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { methodLabel, paymentStatus } from "@/lib/admin/payments";
import { formatDate, formatINR, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deletePayout, deleteWorkEntry } from "../actions";
import { PayoutForm } from "../PaymentForms";

export const metadata: Metadata = { title: "Work entry" };

const NOTICES: Record<string, [string, "success" | "danger"]> = {
  saved: ["Saved.", "success"],
  "payment-deleted": ["Payment removed.", "success"],
  "delete-blocked": ["Payments are recorded against this work, so it can't be deleted. Remove the payments first.", "danger"],
};

export default async function WorkEntryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { notice } = await searchParams;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: e }, { data: payouts }] = await Promise.all([
    supabase.from("work_entries").select("*, staff:staff(id, full_name), project:projects(id, code, name)").eq("id", id).maybeSingle(),
    supabase.from("payouts").select("id, amount_paise, paid_on, method, reference, notes, created_at").eq("work_entry_id", id).order("paid_on").order("created_at"),
  ]);
  if (!e) notFound();
  const payoutIds = (payouts ?? []).map((p) => p.id);
  const [{ data: bal }, { data: activity }] = await Promise.all([
    supabase.from("work_entry_balances").select("paid_paise, balance_paise, payment_status").eq("id", id).maybeSingle(),
    supabase.from("activity_logs").select("id, summary, created_at, actor:profiles(full_name)").in("entity_id", [id, ...payoutIds]).order("created_at", { ascending: false }).limit(20),
  ]);
  const st = paymentStatus(bal?.payment_status);
  const n = NOTICES[notice ?? ""];
  const balance = bal?.balance_paise ?? 0;

  return (
    <>
      <BackLink href={`/admin/payments?staff=${e.staff?.id}`}>{e.staff?.full_name} · ledger</BackLink>
      {n && <Alert tone={n[1]} className="mb-6">{n[0]}</Alert>}
      <PageHeader eyebrow={<span className="flex items-center gap-2">Work entry <Badge tone={st.tone}>{st.label}</Badge></span>}
        title={e.description} description={`${e.staff?.full_name} · ${formatDate(e.work_date)}`}
        actions={<Link href={`/admin/payments/${id}/edit`} className={buttonStyles({ variant: "outline", size: "sm" })}><Pencil aria-hidden className="size-4" /> Edit</Link>} />

      <div className="grid gap-3 sm:grid-cols-3">
        {[["Agreed value", e.gross_paise], ["Paid", bal?.paid_paise ?? 0], ["Remaining balance", balance]].map(([label, v]) => (
          <div key={label as string} className="rounded-2xl border border-line bg-white p-5">
            <p className="text-[13px] font-medium text-muted">{label}</p>
            <p className="mt-2 font-display text-[30px] font-light leading-none tracking-[-0.03em]" data-total={label}>{formatINR(v as number)}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Payments" description="Advances, partial and final payments, oldest first" />
            {payouts?.length ? (
              <ul className="divide-y divide-line">
                {payouts.map((p, i) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                    <span className="w-24 shrink-0 text-sm text-muted">{formatDate(p.paid_on)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold tabular-nums">{formatINR(p.amount_paise)}</span>
                      <span className="block text-xs text-muted">{methodLabel(p.method)}{p.reference ? ` · ${p.reference}` : ""}{p.notes ? ` · ${p.notes}` : ""}{i === 0 && payouts.length > 1 ? " · first payment" : ""}</span>
                    </span>
                    <form action={deletePayout} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="work_entry_id" value={id} />
                      <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" name="confirm" value="yes" required className="size-3.5" /> Remove</label>
                      <SubmitButton variant="ghost" size="sm" pendingLabel="…" className="h-8 px-3 text-xs">Confirm</SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            ) : <p className="px-5 py-4 text-sm text-muted">No payments yet.</p>}
          </Card>
          <Card>
            <CardHeader title="Details" />
            <DetailList items={[
              ["Person", e.staff && <Link href={`/admin/staff/${e.staff.id}`} className="underline-offset-4 hover:underline">{e.staff.full_name}</Link>],
              ["Project", e.project && <Link href={`/admin/projects/${e.project.id}`} className="underline-offset-4 hover:underline">{e.project.code} · {e.project.name}</Link>],
              ["Rate", `${formatINR(e.rate_paise)} · ${optionFor(RATE_TYPES, e.rate_type).label}`],
              ["Quantity", String(Number(e.quantity))],
              ["Notes", e.notes && <span className="whitespace-pre-wrap">{e.notes}</span>],
            ]} />
          </Card>
        </div>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Record a payment" />
            {balance > 0 ? <PayoutForm entryId={id} balancePaise={balance} today={istDay()} />
              : <p className="px-5 py-4 text-sm text-success">Fully paid. Nothing left to record.</p>}
          </Card>
          <ActivityCard items={activity ?? []} title="History" />
          <DangerZone action={deleteWorkEntry} id={id} noun="work entry"
            blocked={payouts?.length ? "Payments are recorded against this work. Remove them first to delete it." : undefined} />
        </div>
      </div>
    </>
  );
}
