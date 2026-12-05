import type { Database } from "@/lib/supabase/database.types";
import type { BadgeTone } from "./ui";

export type InquiryStatus = Database["public"]["Enums"]["inquiry_status"];

export const INQUIRY_STATUSES: { value: InquiryStatus; label: string; tone: BadgeTone }[] = [
  { value: "new", label: "New", tone: "signal" },
  { value: "contacted", label: "Contacted", tone: "info" },
  { value: "qualified", label: "Qualified", tone: "warning" },
  { value: "converted", label: "Converted", tone: "success" },
  { value: "closed", label: "Closed", tone: "muted" },
  { value: "spam", label: "Spam", tone: "danger" },
];

export const inquiryStatus = (value: string) => INQUIRY_STATUSES.find((s) => s.value === value) ?? INQUIRY_STATUSES[0];
export const isInquiryStatus = (value: unknown): value is InquiryStatus => INQUIRY_STATUSES.some((s) => s.value === value);
