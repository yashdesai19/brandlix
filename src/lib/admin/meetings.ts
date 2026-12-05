import "server-only";
import { z } from "zod";
import { istDay } from "@/lib/format";
import { isUuid, zText, zUuidList } from "./forms";

// ---------------------------------------------------------------------------
// Calendar days ('YYYY-MM-DD'). Arithmetic on a calendar day is done at UTC noon, so it never
// shifts a day; moments are converted with the fixed IST offset (India has no daylight saving).
// ---------------------------------------------------------------------------
export const IST_OFFSET = "+05:30";
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isDay = (v: unknown): v is string => typeof v === "string" && DAY_RE.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));
const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const fmtDay = (d: Date) => d.toISOString().slice(0, 10);

export const addDays = (day: string, n: number) => fmtDay(new Date(noon(day).getTime() + n * 86_400_000));
/** Monday of the day's week */
export const weekStart = (day: string) => addDays(day, -((noon(day).getUTCDay() + 6) % 7));
export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
export function addMonths(day: string, n: number) {
  const d = noon(monthStart(day));
  d.setUTCMonth(d.getUTCMonth() + n);
  return fmtDay(d);
}
/** Start of an IST day as an ISO timestamp, for timestamptz range queries. */
export const istMidnight = (day: string) => `${day}T00:00:00${IST_OFFSET}`;
/** IST calendar day of a moment */
export const dayOf = (iso: string) => istDay(0, new Date(iso));
/** IST wall-clock 'HH:MM' of a moment */
export const timeOf = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date(iso));

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "Name <email>" or "email", one per line */
const guests = z.string().transform((v, ctx) => {
  const out: { guest_name: string | null; guest_email: string }[] = [];
  for (const raw of v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const m = raw.match(/^(.*?)\s*<\s*([^<>\s]+)\s*>$/) ?? [null, "", raw];
    const name = (m[1] ?? "").trim().slice(0, 120) || null;
    const email = (m[2] ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      ctx.addIssue({ code: "custom", message: `"${raw.slice(0, 40)}" needs an email address, like Riya Patel <riya@example.com>.` });
      return z.NEVER;
    }
    if (!out.some((g) => g.guest_email === email)) out.push({ guest_name: name, guest_email: email });
  }
  if (out.length > 30) ctx.addIssue({ code: "custom", message: "Up to 30 guests." });
  return out;
});

export const meetingSchema = z.object({
  title: zText.required(200, "Title"),
  date: z.string().refine(isDay, "Pick the meeting date."),
  start_time: z.string().refine((v) => TIME_RE.test(v), "Pick a start time."),
  end_time: z.string().refine((v) => TIME_RE.test(v), "Pick an end time."),
  project_id: z.string().refine((v) => !v || isUuid(v), "Choose a project from the list.").transform((v) => v || null),
  meeting_url: z.string().trim().max(500, "That link is too long.")
    .refine((v) => !v || /^https?:\/\/[^\s]+$/i.test(v), "The meeting link must start with https://").transform((v) => v || null),
  agenda: zText.optional(5000, "Agenda"),
  notes: zText.optional(5000, "Notes"),
  follow_ups: zText.optional(5000, "Follow-up actions"),
  staff_ids: zUuidList,
  client_ids: zUuidList,
  guests,
}).refine((v) => v.end_time > v.start_time, {
  when: (p) => !p.issues.some((i) => i.path?.[0] === "start_time" || i.path?.[0] === "end_time"),
  path: ["end_time"], message: "The meeting must end after it starts.",
});

export type MeetingInput = z.infer<typeof meetingSchema>;

export const toMoment = (day: string, time: string) => `${day}T${time}:00${IST_OFFSET}`;
