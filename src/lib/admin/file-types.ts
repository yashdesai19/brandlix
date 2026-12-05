/** File formats and limits, shared by the upload form (browser) and the Server Actions. */
/**
 * Brief §3.6 target formats. The extension decides what is accepted (design tools report
 * AI / PSD / CDR with inconsistent MIME types); the content type is stored for previews.
 */
export const FILE_TYPES: Record<string, { label: string; mime: string; preview: "image" | "pdf" | null }> = {
  ai: { label: "Illustrator", mime: "application/postscript", preview: null },
  psd: { label: "Photoshop", mime: "image/vnd.adobe.photoshop", preview: null },
  cdr: { label: "CorelDRAW", mime: "application/vnd.corel-draw", preview: null },
  pdf: { label: "PDF", mime: "application/pdf", preview: "pdf" },
  png: { label: "PNG", mime: "image/png", preview: "image" },
  jpg: { label: "JPG", mime: "image/jpeg", preview: "image" },
  jpeg: { label: "JPG", mime: "image/jpeg", preview: "image" },
  zip: { label: "ZIP", mime: "application/zip", preview: null },
};
export const ACCEPT = Object.keys(FILE_TYPES).map((e) => `.${e}`).join(",");

/** Same as the private bucket's limit (Supabase free plan: 50 MB per file). Raise both on a paid plan. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export const extOf = (name: string) => name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
export const fileType = (name: string) => FILE_TYPES[extOf(name)] ?? null;

export const KINDS = [
  { value: "reference", label: "Reference" },
  { value: "draft", label: "Draft / design" },
  { value: "final", label: "Final" },
] as const;
export type Kind = (typeof KINDS)[number]["value"];
export const formatBytes = (n: number | null | undefined) => {
  const b = n ?? 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1024 / 1024).toFixed(b < 10 * 1024 * 1024 ? 1 : 0)} MB`;
};

/** Brief §3.6 approval states (the latest review of a version; none yet = pending review). */
export const APPROVALS = [
  { value: "pending_review", label: "Pending Review", tone: "warning" },
  { value: "approved", label: "Approved", tone: "success" },
  { value: "revision_required", label: "Revision Required", tone: "danger" },
] as const;
export const approvalFor = (v: string | null | undefined) => APPROVALS.find((a) => a.value === v) ?? APPROVALS[0];
