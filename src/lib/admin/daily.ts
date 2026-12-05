import "server-only";
import { z } from "zod";
import { isUuid, zText } from "./forms";
import { isDay } from "./meetings";

export const dailyReportSchema = z.object({
  report_date: z.string().refine(isDay, "Pick the date."),
  staff_id: z.string().refine(isUuid, "Choose the person."),
  project_id: z.string().refine((v) => !v || isUuid(v), "Choose a project from the list.").transform((v) => v || null),
  completed_work: zText.required(5000, "Completed work"),
  hours: z.string().transform((v, ctx) => {
    const clean = v.trim();
    if (!clean) return null;
    const n = Number(clean);
    if (!/^\d{1,2}(\.\d{1,2})?$/.test(clean) || n > 24) { ctx.addIssue({ code: "custom", message: "Hours must be between 0 and 24, e.g. 6.5." }); return z.NEVER; }
    return n;
  }),
  pending_work: zText.optional(5000, "Pending work"),
  notes: zText.optional(5000, "Notes"),
});

/** Formats hours: 6.5 -> "6.5 h"; null -> "—" */
export const formatHours = (h: number | null | undefined) => (h == null ? "—" : `${Number(h.toFixed(2))} h`);
