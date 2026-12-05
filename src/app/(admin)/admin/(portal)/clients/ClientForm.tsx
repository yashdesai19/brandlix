"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, FormField, formHelpers } from "@/components/admin/form";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { buttonStyles, Card, Input, Textarea } from "@/components/admin/ui";
import type { FormState } from "@/lib/admin/forms";
import { saveClient } from "./actions";

export interface ClientFormValues { id?: string; company_name: string; contact_person: string; email: string; phone: string; address: string; notes: string }

export function ClientForm({ initial }: { initial: ClientFormValues }) {
  const [state, action] = useActionState<FormState, FormData>(saveClient, null);
  const { value, error, formKey } = formHelpers(state, { ...initial });
  return (
    <form key={formKey} action={action} className="grid gap-6" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormError state={state} />
      <Card className="grid gap-5 p-5 md:grid-cols-2">
        <FormField name="company_name" label="Client / company name" error={error("company_name")} className="md:col-span-2">
          <Input id="company_name" name="company_name" defaultValue={value("company_name")} required maxLength={160} autoComplete="off" />
        </FormField>
        <FormField name="contact_person" label="Contact person" error={error("contact_person")}>
          <Input id="contact_person" name="contact_person" defaultValue={value("contact_person")} maxLength={120} autoComplete="off" />
        </FormField>
        <FormField name="email" label="Email" error={error("email")}>
          <Input id="email" name="email" type="email" defaultValue={value("email")} maxLength={254} autoComplete="off" />
        </FormField>
        <FormField name="phone" label="Phone" error={error("phone")}>
          <Input id="phone" name="phone" type="tel" defaultValue={value("phone")} maxLength={40} autoComplete="off" />
        </FormField>
        <FormField name="address" label="Address" hint="Optional" error={error("address")}>
          <Input id="address" name="address" defaultValue={value("address")} maxLength={500} autoComplete="off" />
        </FormField>
        <FormField name="notes" label="Internal notes" hint="Only admins see these." error={error("notes")} className="md:col-span-2">
          <Textarea id="notes" name="notes" defaultValue={value("notes")} maxLength={5000} />
        </FormField>
      </Card>
      <div className="flex gap-2">
        <SubmitButton pendingLabel="Saving…">{initial.id ? "Save changes" : "Add client"}</SubmitButton>
        <Link href={initial.id ? `/admin/clients/${initial.id}` : "/admin/clients"} className={buttonStyles({ variant: "ghost" })}>Cancel</Link>
      </div>
    </form>
  );
}
