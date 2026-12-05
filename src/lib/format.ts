/** Formatting for the admin portal. The studio works in India, so dates use IST and money uses ₹. */
export const TIME_ZONE = "Asia/Kolkata";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
/** 15000000 paise -> "₹1,50,000" */
export const formatINR = (paise: number | null | undefined) => inr.format(Math.round((paise ?? 0) / 100));

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE });
const shortDateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: TIME_ZONE });
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TIME_ZONE });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: TIME_ZONE });

/** Accepts timestamps and plain 'YYYY-MM-DD' dates (read as that calendar day). */
const toDate = (value: string | Date) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00+05:30`) : new Date(value));

export const formatDate = (value: string | Date) => dateFmt.format(toDate(value));
export const formatShortDate = (value: string | Date) => shortDateFmt.format(toDate(value));
export const formatTime = (value: string | Date) => timeFmt.format(toDate(value));
export const formatDateTime = (value: string | Date) => dateTimeFmt.format(toDate(value));

/** Calendar day in IST as 'YYYY-MM-DD', optionally shifted by whole days. */
export function istDay(offsetDays = 0, from: Date = new Date()): string {
  const shifted = new Date(from.getTime() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(shifted);
}

/** Start and end of an IST calendar day as ISO timestamps, for timestamptz range queries. */
export const istDayBounds = (day: string) => ({ from: `${day}T00:00:00+05:30`, to: `${istDay(1, new Date(`${day}T12:00:00+05:30`))}T00:00:00+05:30` });

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
/** "5 minutes ago", "yesterday", … */
export function timeAgo(value: string | Date, now: Date = new Date()): string {
  const seconds = Math.round((new Date(value).getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return "just now";
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), "minute");
  if (abs < 86_400) return rtf.format(Math.round(seconds / 3600), "hour");
  if (abs < 86_400 * 7) return rtf.format(Math.round(seconds / 86_400), "day");
  return formatDate(value);
}

/** 'revision_required' -> 'Revision required' */
export const humanize = (value: string) => {
  const s = value.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
