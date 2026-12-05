import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/admin/auth";
import { filteredEntries, parsePaymentFilters, paymentStatus, type EntryRow } from "@/lib/admin/payments";
import { formatDate, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/** Spreadsheet-safe cell: quoted, and formulas neutralised. */
const cell = (value: unknown) => {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
const rupees = (paise: number) => (paise / 100).toFixed(2);

/** CSV of the payment ledger with the current filters (brief §3.7 / §3.10). Amounts in rupees. */
export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session || session === "no-access") return new NextResponse("Not allowed", { status: 403 });
  const f = parsePaymentFilters(Object.fromEntries(request.nextUrl.searchParams));
  const supabase = await createClient();
  const [{ data, error }, { data: staff }, { data: projects }] = await Promise.all([
    filteredEntries(supabase, f).order("work_date", { ascending: false }).limit(10000),
    supabase.from("staff").select("id, full_name"),
    supabase.from("projects").select("id, code, name"),
  ]);
  if (error) return new NextResponse("Export failed", { status: 500 });
  const nameOf = new Map((staff ?? []).map((s) => [s.id, s.full_name]));
  const projectOf = new Map((projects ?? []).map((p) => [p.id, `${p.code} ${p.name}`]));

  const header = ["Work date", "Person", "Project", "Work", "Rate type", "Rate (₹)", "Quantity", "Value (₹)", "Paid (₹)", "Balance (₹)", "Status", "Last paid"];
  const lines = [header.map(cell).join(","), ...((data ?? []) as unknown as EntryRow[]).map((r) => [
    formatDate(r.work_date), nameOf.get(r.staff_id), r.project_id ? projectOf.get(r.project_id) : "", r.description, r.rate_type,
    rupees(r.rate_paise), Number(r.quantity), rupees(r.gross_paise), rupees(r.paid_paise), rupees(r.balance_paise),
    paymentStatus(r.payment_status).label, r.last_paid_on ? formatDate(r.last_paid_on) : "",
  ].map(cell).join(","))];

  return new NextResponse("﻿" + lines.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="brandlix-payments-${istDay()}.csv"`,
      "cache-control": "no-store",
    },
  });
}
