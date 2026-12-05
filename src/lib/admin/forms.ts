import { z } from "zod";

/** What a create/edit Server Action returns to its form (it redirects on success). */
export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** What was submitted, so the form can show it again instead of resetting to the saved values. */
  values?: Record<string, string | string[]>;
} | null;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);

/** Every text field of a form (files left out), multi-value fields as arrays. */
export function formValues(fd: FormData, multi: string[] = []): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const key of new Set(fd.keys())) {
    if (key.startsWith("$ACTION")) continue;
    const all = fd.getAll(key).filter((v): v is string => typeof v === "string");
    out[key] = multi.includes(key) ? all : (all[0] ?? "");
  }
  for (const key of multi) out[key] ??= [];
  return out;
}

/** Zod issues -> { field: first message } */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/** Validation failed: show the messages and keep what was typed. */
export const invalid = (error: z.ZodError, values: Record<string, string | string[]>): FormState => ({
  error: "Please check the highlighted fields.",
  fieldErrors: fieldErrorsOf(error),
  values,
});

/** Search text that is safe inside a PostgREST or() / ilike filter. */
export const cleanSearch = (q: string | undefined, max = 80) => (q ?? "").replace(/[,()%*\\:"]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export const parsePage = (page: string | undefined) => Math.max(1, Math.min(1000, Number.parseInt(page ?? "1", 10) || 1));

/** "1,50,000" or "1500.50" (rupees) -> paise. null = empty. NaN = not a valid amount. */
export function rupeesToPaise(text: string): number | null {
  const clean = text.replace(/[₹,\s]/g, "");
  if (!clean) return null;
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(clean)) return Number.NaN;
  return Math.round(Number(clean) * 100);
}
/** paise -> "150000" or "1500.5" for an input's default value */
export const paiseToRupees = (paise: number | null | undefined) => (paise == null ? "" : String(paise / 100));

// ---------------------------------------------------------------------------
// Field building blocks
// ---------------------------------------------------------------------------
const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} is limited to ${max.toLocaleString("en-IN")} characters.`).transform((v) => v || null);

export const zText = {
  required: (max: number, label: string) => z.string().trim().min(1, `${label} is required.`).max(max, `${label} is limited to ${max} characters.`),
  optional: optionalText,
};

export const zEmail = z.string().trim().max(254, "That email is too long.")
  .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address.")
  .transform((v) => v.toLowerCase() || null);

export const zPhone = z.string().trim().max(40, "That phone number is too long.")
  .refine((v) => !v || /^[+\d][\d\s()-]{5,}$/.test(v), "Use digits, spaces, +, - or brackets.")
  .transform((v) => v || null);

export const zDate = z.string().trim()
  .refine((v) => !v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))), "Pick a valid date.")
  .transform((v) => v || null);

export const zRupees = (label: string) => z.string()
  .transform((v, ctx) => {
    const paise = rupeesToPaise(v);
    if (Number.isNaN(paise)) {
      ctx.addIssue({ code: "custom", message: `${label} must be an amount in rupees, like 25000 or 1,50,000.` });
      return z.NEVER;
    }
    return paise;
  });

export const zEnum = <T extends string>(values: readonly T[], message: string) =>
  z.string().refine((v): v is T => (values as readonly string[]).includes(v), message).transform((v) => v as T);

export const zOptionalEnum = <T extends string>(values: readonly T[], message: string) =>
  z.string().refine((v) => !v || (values as readonly string[]).includes(v), message).transform((v) => (v || null) as T | null);

export const zUuidList = z.array(z.string()).max(50, "Too many people selected.")
  .refine((ids) => ids.every(isUuid), "Pick people from the list.")
  .transform((ids) => [...new Set(ids)]);

/** Postgres error -> a sentence for the admin. */
export function dbErrorMessage(error: { code?: string; message?: string } | null, fallback = "Couldn't save. Try again."): string {
  if (!error) return fallback;
  if (error.code === "23503") return "This record is still linked to other records.";
  if (error.code === "23505") return "A record with these details already exists.";
  if (error.code === "23514") return "Some values aren't allowed. Check the dates and amounts.";
  if (error.code === "42501") return "You don't have permission to do that.";
  return fallback;
}
