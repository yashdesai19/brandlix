import "server-only";
import { z } from "zod";
import { RATE_TYPES, RECORD_STATUSES, WORK_TYPES } from "@/components/admin/status";
import type { createClient } from "@/lib/supabase/server";
import { zDate, zEmail, zEnum, zOptionalEnum, zPhone, zRupees, zText } from "./forms";

type Client = Awaited<ReturnType<typeof createClient>>;

export const BUCKET = "project-files";
/** Avatars are resized in the browser to a small WebP; this is the hard limit on the server. */
export const AVATAR_MAX_BYTES = 512 * 1024;
export const AVATAR_TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };

export const staffSchema = z.object({
  full_name: zText.required(120, "Full name"),
  email: zEmail,
  phone: zPhone,
  skills: z.string().transform((v) => [...new Set(v.split(",").map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean))])
    .refine((list) => list.length <= 20, "Up to 20 skills.")
    .refine((list) => list.every((s) => s.length <= 40), "Each skill is limited to 40 characters.")
    .refine((list) => list.every((s) => !/[{}"\\]/.test(s)), "Skills can't contain { } \" or \\."),
  work_type: zEnum(WORK_TYPES.map((o) => o.value), "Choose full-time or freelance."),
  rate_type: zOptionalEnum(RATE_TYPES.map((o) => o.value), "Choose a rate type."),
  agreed_rate_paise: zRupees("Agreed rate"),
  joined_on: zDate,
  status: zEnum(RECORD_STATUSES.map((o) => o.value), "Choose active or inactive."),
  notes: zText.optional(5000, "Notes"),
}).refine((v) => v.agreed_rate_paise === null || v.rate_type !== null, { when: (p) => !p.issues.some((i) => i.path?.[0] === "agreed_rate_paise" || i.path?.[0] === "rate_type"), path: ["rate_type"], message: "Say what the agreed rate is per." });

export type StaffInput = z.infer<typeof staffSchema>;

/** Time-limited links (1 hour) for avatars kept in the private bucket. */
export async function avatarUrls(supabase: Client, paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(paths.filter((p): p is string => !!p))];
  const out = new Map<string, string>();
  if (!wanted.length) return out;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(wanted, 3600);
  for (const row of data ?? []) if (row.path && row.signedUrl) out.set(row.path, row.signedUrl);
  return out;
}

/** Active staff for "assign to" pickers (plus any inactive people already assigned, so they still show). */
export async function staffOptions(supabase: Client, includeIds: string[] = []) {
  const { data } = await supabase.from("staff").select("id, full_name, status, work_type, skills").order("full_name");
  return (data ?? []).filter((s) => s.status === "active" || includeIds.includes(s.id));
}
