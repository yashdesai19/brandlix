"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { dailyReportSchema } from "@/lib/admin/daily";
import { dbErrorMessage, formValues, invalid, isUuid, type FormState } from "@/lib/admin/forms";
import { createClient } from "@/lib/supabase/server";

/** Enter or update one person's work for one day. */
export async function saveDailyReport(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const values = formValues(fd);
  const rawId = fd.get("id");
  const editing = typeof rawId === "string" && rawId !== "";
  if (editing && !isUuid(rawId)) return { error: "Something was missing. Reload the page and try again.", values };
  const parsed = dailyReportSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const supabase = await createClient();
  const { data, error } = editing
    ? await supabase.from("daily_reports").update(parsed.data).eq("id", rawId).select("id, report_date").maybeSingle()
    : await supabase.from("daily_reports").insert(parsed.data).select("id, report_date").single();
  if (error || !data) return { error: dbErrorMessage(error), values };
  revalidatePath("/admin", "layout");
  // back to the list around that day, so the new record is in view
  redirect(`/admin/daily-reports?from=${data.report_date}&to=${data.report_date}&notice=saved`);
}

export async function deleteDailyReport(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = fd.get("id");
  if (!isUuid(id) || fd.get("confirm") !== "yes") return;
  const supabase = await createClient();
  await supabase.from("daily_reports").delete().eq("id", id);
  revalidatePath("/admin", "layout");
  redirect("/admin/daily-reports?notice=deleted");
}
