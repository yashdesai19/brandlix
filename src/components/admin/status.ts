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

// ---------------------------------------------------------------------------
// Phase 3: staff, clients, projects, tasks
// ---------------------------------------------------------------------------
type Enums = Database["public"]["Enums"];
export type WorkType = Enums["work_type"];
export type RateType = Enums["rate_type"];
export type RecordStatus = Enums["record_status"];
export type ProjectCategory = Enums["project_category"];
export type ProjectStatus = Enums["project_status"];
export type TaskStatus = Enums["task_status"];
export type TaskPriority = Enums["task_priority"];

export interface Option<T extends string> { value: T; label: string; tone: BadgeTone }

export const WORK_TYPES: Option<WorkType>[] = [
  { value: "full_time", label: "Full-time", tone: "info" },
  { value: "freelance", label: "Freelance", tone: "neutral" },
];
export const RATE_TYPES: Option<RateType>[] = [
  { value: "per_design", label: "Per design", tone: "neutral" },
  { value: "per_project", label: "Per project", tone: "neutral" },
  { value: "hourly", label: "Hourly", tone: "neutral" },
];
export const RECORD_STATUSES: Option<RecordStatus>[] = [
  { value: "active", label: "Active", tone: "success" },
  { value: "inactive", label: "Inactive", tone: "muted" },
];
export const PROJECT_CATEGORIES: Option<ProjectCategory>[] = [
  { value: "logo_branding", label: "Logo / Branding", tone: "neutral" },
  { value: "social_media", label: "Social Media Design", tone: "neutral" },
  { value: "brochure_catalogue", label: "Brochure / Catalogue", tone: "neutral" },
  { value: "packaging", label: "Packaging", tone: "neutral" },
  { value: "print", label: "Print Design", tone: "neutral" },
  { value: "other", label: "Other Graphic Design", tone: "neutral" },
];
export const PROJECT_STATUSES: Option<ProjectStatus>[] = [
  { value: "new", label: "New", tone: "signal" },
  { value: "in_progress", label: "In Progress", tone: "info" },
  { value: "review", label: "Review", tone: "warning" },
  { value: "approved", label: "Approved", tone: "success" },
  { value: "on_hold", label: "On Hold", tone: "muted" },
  { value: "completed", label: "Completed", tone: "success" },
];
export const TASK_STATUSES: Option<TaskStatus>[] = [
  { value: "todo", label: "To Do", tone: "neutral" },
  { value: "in_progress", label: "In Progress", tone: "info" },
  { value: "submitted", label: "Submitted for Review", tone: "warning" },
  { value: "revision_required", label: "Revision Required", tone: "danger" },
  { value: "completed", label: "Completed", tone: "success" },
];
export const TASK_PRIORITIES: Option<TaskPriority>[] = [
  { value: "low", label: "Low", tone: "muted" },
  { value: "medium", label: "Medium", tone: "neutral" },
  { value: "high", label: "High", tone: "warning" },
  { value: "urgent", label: "Urgent", tone: "danger" },
];

/** The option for a value (falls back to the first one, so a label is always shown). */
export const optionFor = <T extends string>(list: Option<T>[], value: string | null | undefined) => list.find((o) => o.value === value) ?? list[0];
/** Type guard: is `value` one of the list's values? */
export const isOption = <T extends string>(list: Option<T>[], value: unknown): value is T => list.some((o) => o.value === value);
