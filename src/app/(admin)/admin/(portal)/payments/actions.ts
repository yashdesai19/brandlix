"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { dbErrorMessage, formValues, invalid, isUuid, type FormState } from "@/lib/admin/forms";
import { payoutSchema, workEntrySchema } from "@/lib/admin/payments";
import { formatINR } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/** Agreed work for a freelancer: rate × quantity = gross (computed by the database). */
export async function saveWorkEntry(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd);
  const rawId = fd.get("id");
  const editing = typeof rawId === "string" && rawId !== "";
  if (editing && !isUuid(rawId)) return { error: "Something was missing. Reload the page and try again.", values };
  const parsed = workEntrySchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = editing
    ? await supabase.from("work_entries").update(parsed.data).eq("id", rawId).select("id").maybeSingle()
    : await supabase.from("work_entries").insert(parsed.data).select("id").single();
  if (error?.code === "23514") {
    // lowering the value below what's already been paid
    return { error: "Please check the highlighted fields.", fieldErrors: { quantity: "The new value is less than what has already been paid. Delete or edit payments first." }, values };
  }
  if (error || !data) return { error: dbErrorMessage(error), values };
  revalidatePath("/admin", "layout");
  redirect(`/admin/payments/${data.id}?notice=saved`);
}

export async function deleteWorkEntry(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  if (!isUuid(id) || fd.get("confirm") !== "yes") return;
  const supabase = await createClient();
  const { error } = await supabase.from("work_entries").delete().eq("id", id);
  if (error) redirect(`/admin/payments/${id}?notice=delete-blocked`);
  revalidatePath("/admin", "layout");
  redirect("/admin/payments?notice=deleted");
}

/** An advance, partial or final payment. The database refuses anything above the remaining balance. */
export async function recordPayout(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd);
  const entryId = fd.get("work_entry_id");
  if (!isUuid(entryId)) return { error: "Something was missing. Reload the page and try again.", values };
  const parsed = payoutSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data: entry } = await supabase.from("work_entry_balances").select("balance_paise").eq("id", entryId).maybeSingle();
  if (!entry) return { error: "That work entry no longer exists.", values };
  if (parsed.data.amount_paise > (entry.balance_paise ?? 0)) {
    return { error: "Please check the highlighted fields.", fieldErrors: { amount_paise: `That's more than the remaining balance (${formatINR(entry.balance_paise)}).` }, values };
  }
  const { error } = await supabase.from("payouts").insert({ ...parsed.data, work_entry_id: entryId });
  if (error?.code === "23514") return { error: "Please check the highlighted fields.", fieldErrors: { amount_paise: "That's more than the remaining balance." }, values };
  if (error) return { error: dbErrorMessage(error), values };
  revalidatePath("/admin", "layout");
  return { values: { recorded: "yes" } };
}

/** Removes a payment recorded by mistake (the removal is logged). */
export async function deletePayout(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  const entryId = fd.get("work_entry_id");
  if (!isUuid(id) || !isUuid(entryId) || fd.get("confirm") !== "yes") return;
  const supabase = await createClient();
  await supabase.from("payouts").delete().eq("id", id).eq("work_entry_id", entryId);
  revalidatePath("/admin", "layout");
  redirect(`/admin/payments/${entryId}?notice=payment-deleted`);
}
