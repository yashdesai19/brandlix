import "server-only";
import { z } from "zod";
import { RATE_TYPES } from "@/components/admin/status";
import type { BadgeTone } from "@/components/admin/ui";
import type { createClient } from "@/lib/supabase/server";
import { cleanSearch, isUuid, parsePage, zDate, zEnum, zText } from "./forms";
import { isDay } from "./meetings";

type Client = Awaited<ReturnType<typeof createClient>>;

export const PAYMENT_STATUSES: { value: "pending" | "partially_paid" | "paid"; label: string; tone: BadgeTone }[] = [
  { value: "pending", label: "Pending", tone: "warning" },
  { value: "partially_paid", label: "Partially Paid", tone: "info" },
  { value: "paid", label: "Paid", tone: "success" },
];
export const PAYMENT_METHODS = [
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "cheque", label: "Cheque" },
  { value: "card", label: "Card" },
  { value: "other", label: "Other" },
] as const;
export const methodLabel = (v: string) => PAYMENT_METHODS.find((m) => m.value === v)?.label ?? v;
export const paymentStatus = (v: string | null | undefined) => PAYMENT_STATUSES.find((s) => s.value === v) ?? PAYMENT_STATUSES[0];

/** Rupees with up to 2 decimals, required, > 0 -> paise */
const zAmount = (label: string, allowZero = false) => z.string().transform((v, ctx) => {
  const clean = v.replace(/[₹,\s]/g, "");
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(clean)) { ctx.addIssue({ code: "custom", message: `${label} must be an amount in rupees, like 1500 or 1,500.50.` }); return z.NEVER; }
  const paise = Math.round(Number(clean) * 100);
  if (!allowZero && paise <= 0) { ctx.addIssue({ code: "custom", message: `${label} must be more than ₹0.` }); return z.NEVER; }
  return paise;
});

export const workEntrySchema = z.object({
  staff_id: z.string().refine(isUuid, "Choose the person."),
  project_id: z.string().refine((v) => !v || isUuid(v), "Choose a project from the list.").transform((v) => v || null),
  description: zText.required(300, "Work description"),
  rate_type: zEnum(RATE_TYPES.map((o) => o.value), "Choose a rate type."),
  rate_paise: zAmount("Agreed rate", true),
  quantity: z.string().transform((v, ctx) => {
    const clean = v.replace(/[,\s]/g, "");
    const n = Number(clean);
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(clean) || n <= 0) { ctx.addIssue({ code: "custom", message: "Quantity must be a number above 0 (up to 2 decimals), e.g. 12 or 7.5." }); return z.NEVER; }
    return n;
  }),
  work_date: zDate.refine((v) => v !== null, "Pick the work date.").transform((v) => v!),
  notes: zText.optional(5000, "Notes"),
});

export const payoutSchema = z.object({
  amount_paise: zAmount("Amount"),
  paid_on: zDate.refine((v) => v !== null, "Pick the payment date.").transform((v) => v!),
  method: zEnum(PAYMENT_METHODS.map((m) => m.value), "Choose how it was paid."),
  reference: z.string().trim().max(120, "Reference is limited to 120 characters.").transform((v) => v || null),
  notes: zText.optional(2000, "Notes"),
});

export interface PaymentFilters { staff?: string; project?: string; status?: "pending" | "partially_paid" | "paid"; from?: string; to?: string; q: string; page: number }

export function parsePaymentFilters(sp: Record<string, string | undefined>): PaymentFilters {
  return {
    staff: isUuid(sp.staff) ? sp.staff : undefined,
    project: isUuid(sp.project) ? sp.project : undefined,
    status: PAYMENT_STATUSES.find((s) => s.value === sp.status)?.value,
    from: isDay(sp.from) ? sp.from : undefined,
    to: isDay(sp.to) ? sp.to : undefined,
    q: cleanSearch(sp.q),
    page: parsePage(sp.page),
  };
}

export const ENTRY_COLUMNS = "id, staff_id, project_id, description, rate_type, rate_paise, quantity, work_date, gross_paise, paid_paise, balance_paise, payment_status, last_paid_on";

/** Work entries (with computed balances) matching the ledger filters; dates filter the work date. */
export function filteredEntries(supabase: Client, f: PaymentFilters, columns = ENTRY_COLUMNS, count = false) {
  let q = supabase.from("work_entry_balances").select(columns, count ? { count: "exact" } : undefined);
  if (f.staff) q = q.eq("staff_id", f.staff);
  if (f.project) q = q.eq("project_id", f.project);
  if (f.status) q = q.eq("payment_status", f.status);
  if (f.from) q = q.gte("work_date", f.from);
  if (f.to) q = q.lte("work_date", f.to);
  if (f.q) q = q.ilike("description", `%${f.q}%`);
  return q;
}

export interface EntryRow {
  id: string; staff_id: string; project_id: string | null; description: string; rate_type: string; rate_paise: number; quantity: number;
  work_date: string; gross_paise: number; paid_paise: number; balance_paise: number; payment_status: "pending" | "partially_paid" | "paid"; last_paid_on: string | null;
}
