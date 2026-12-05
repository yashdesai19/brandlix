"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { FormError, FormField, formHelpers } from "@/components/admin/form";
import { RATE_TYPES } from "@/components/admin/status";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Alert, buttonStyles, Card, Input, Select, Textarea } from "@/components/admin/ui";
import type { FormState } from "@/lib/admin/forms";
import { formatINR } from "@/lib/format";
import { recordPayout, saveWorkEntry } from "./actions";

const METHODS = [["upi", "UPI"], ["bank_transfer", "Bank transfer"], ["cash", "Cash"], ["cheque", "Cheque"], ["card", "Card"], ["other", "Other"]] as const;
const toPaise = (v: string) => { const c = v.replace(/[₹,\s]/g, ""); return /^\d+(\.\d{1,2})?$/.test(c) ? Math.round(Number(c) * 100) : null; };

export interface WorkEntryValues { id?: string; staff_id: string; project_id: string; description: string; rate_type: string; rate_paise: string; quantity: string; work_date: string; notes: string }

export function WorkEntryForm({ initial, people, projects }: {
  initial: WorkEntryValues;
  people: { id: string; full_name: string; rate_type: string | null; agreed_rate_paise: number | null; status: string }[];
  projects: { id: string; code: string; name: string }[];
}) {
  const [state, action] = useActionState<FormState, FormData>(saveWorkEntry, null);
  const { value, error, formKey } = formHelpers(state, { ...initial });
  const [rate, setRate] = useState(value("rate_paise"));
  const [qty, setQty] = useState(value("quantity") || "1");
  const rateTypeRef = useRef<HTMLSelectElement>(null);
  const ratePaise = toPaise(rate);
  const q = Number(qty.replace(/[,\s]/g, ""));
  const gross = ratePaise !== null && q > 0 ? Math.round(ratePaise * q) : null;

  /** choosing a person fills in their agreed rate, when the rate is still empty */
  function onPerson(id: string) {
    const p = people.find((x) => x.id === id);
    if (!p) return;
    if (!rate && p.agreed_rate_paise != null) setRate(String(p.agreed_rate_paise / 100));
    if (p.rate_type && rateTypeRef.current && !initial.id) rateTypeRef.current.value = p.rate_type;
  }

  return (
    <form key={formKey} action={action} className="grid gap-6" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormError state={state} />
      <Card className="grid gap-5 p-5 md:grid-cols-2">
        <FormField name="staff_id" label="Freelancer / staff member" error={error("staff_id")}>
          <Select id="staff_id" name="staff_id" defaultValue={value("staff_id")} onChange={(e) => onPerson(e.target.value)} required>
            <option value="">Choose…</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.full_name}{p.status === "inactive" ? " (inactive)" : ""}</option>)}
          </Select>
        </FormField>
        <FormField name="project_id" label="Project" hint="Optional" error={error("project_id")}>
          <Select id="project_id" name="project_id" defaultValue={value("project_id")}>
            <option value="">No project</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
          </Select>
        </FormField>
        <FormField name="description" label="Work" error={error("description")} className="md:col-span-2">
          <Input id="description" name="description" defaultValue={value("description")} maxLength={300} placeholder="e.g. 12 Instagram post designs" autoComplete="off" />
        </FormField>
        <FormField name="rate_type" label="Rate type" error={error("rate_type")}>
          <Select ref={rateTypeRef} id="rate_type" name="rate_type" defaultValue={value("rate_type") || "per_design"}>
            {RATE_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </FormField>
        <FormField name="work_date" label="Work date" error={error("work_date")}>
          <Input id="work_date" name="work_date" type="date" defaultValue={value("work_date")} />
        </FormField>
        <FormField name="rate_paise" label="Agreed rate (₹)" error={error("rate_paise")}>
          <Input id="rate_paise" name="rate_paise" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="e.g. 1,500" />
        </FormField>
        <FormField name="quantity" label="Quantity completed" hint="Designs, projects or hours" error={error("quantity")}>
          <Input id="quantity" name="quantity" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
        </FormField>
        <div className="rounded-xl bg-paper px-4 py-3 md:col-span-2" aria-live="polite">
          <p className="text-[13px] text-muted">Gross amount (rate × quantity)</p>
          <p className="mt-0.5 font-display text-2xl font-light tracking-tight" data-gross>{gross !== null ? formatINR(gross) : "—"}</p>
        </div>
        <FormField name="notes" label="Notes" error={error("notes")} className="md:col-span-2">
          <Textarea id="notes" name="notes" defaultValue={value("notes")} maxLength={5000} className="min-h-20" />
        </FormField>
      </Card>
      <div className="flex gap-2">
        <SubmitButton pendingLabel="Saving…">{initial.id ? "Save changes" : "Add work entry"}</SubmitButton>
        <Link href={initial.id ? `/admin/payments/${initial.id}` : "/admin/payments"} className={buttonStyles({ variant: "ghost" })}>Cancel</Link>
      </div>
    </form>
  );
}

export function PayoutForm({ entryId, balancePaise, today }: { entryId: string; balancePaise: number; today: string }) {
  const [state, action] = useActionState<FormState, FormData>(recordPayout, null);
  const recorded = state?.values?.recorded === "yes" && !state.error;
  const { value, error, formKey } = formHelpers(recorded ? null : state, { amount_paise: "", paid_on: today, method: "bank_transfer", reference: "", notes: "" });
  return (
    <form key={recorded ? "recorded" : formKey} action={action} className="grid gap-4 p-5" noValidate>
      <input type="hidden" name="work_entry_id" value={entryId} />
      <FormError state={state} />
      {recorded && <Alert tone="success">Payment recorded.</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="amount_paise" label="Amount (₹)" hint={`Remaining: ${formatINR(balancePaise)}`} error={error("amount_paise")}>
          <Input id="amount_paise" name="amount_paise" inputMode="decimal" defaultValue={value("amount_paise")} />
        </FormField>
        <FormField name="paid_on" label="Paid on" error={error("paid_on")}>
          <Input id="paid_on" name="paid_on" type="date" defaultValue={value("paid_on")} />
        </FormField>
        <FormField name="method" label="Method" error={error("method")}>
          <Select id="method" name="method" defaultValue={value("method")}>
            {METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </FormField>
        <FormField name="reference" label="Transaction reference" hint="UTR, cheque no. or transaction ID" error={error("reference")}>
          <Input id="reference" name="reference" defaultValue={value("reference")} maxLength={120} autoComplete="off" />
        </FormField>
      </div>
      <FormField name="notes" label="Notes" error={error("notes")}>
        <Input id="notes" name="notes" defaultValue={value("notes")} maxLength={2000} placeholder="e.g. Advance" autoComplete="off" />
      </FormField>
      <SubmitButton pendingLabel="Saving…" className="justify-self-start">Record payment</SubmitButton>
    </form>
  );
}
