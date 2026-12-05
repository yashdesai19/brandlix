"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { clientSchema } from "@/lib/admin/clients";
import { dbErrorMessage, formValues, invalid, isUuid, type FormState } from "@/lib/admin/forms";
import { createClient } from "@/lib/supabase/server";

export async function saveClient(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd);
  const rawId = fd.get("id");
  const editing = typeof rawId === "string" && rawId !== "";
  if (editing && !isUuid(rawId)) return { error: "Something was missing. Reload the page and try again.", values };
  const parsed = clientSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = editing
    ? await supabase.from("clients").update(parsed.data).eq("id", rawId).select("id").maybeSingle()
    : await supabase.from("clients").insert(parsed.data).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error), values };

  revalidatePath("/admin", "layout");
  redirect(`/admin/clients/${data.id}?notice=saved`);
}

/** Only a client without projects can be deleted (projects keep their client). */
export async function deleteClient(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  if (!isUuid(id) || fd.get("confirm") !== "yes") return;
  const supabase = await createClient();
  const { error } = await supabase.from("clients").delete().eq("id", id);
  if (error) redirect(`/admin/clients/${id}?notice=delete-blocked`);
  revalidatePath("/admin", "layout");
  redirect("/admin/clients?notice=deleted");
}
