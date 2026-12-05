import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { SITE } from "@/config/site";
import { BUDGETS, NEEDS, TIMES } from "@/data/brief";
import { sendEmail } from "@/lib/email";
import { createServiceClient } from "@/lib/supabase/service";

/** What the Contact brief sends. Anything else is rejected. */
export const inquiryInput = z.object({
  services: z.array(z.enum(NEEDS)).min(1).max(NEEDS.length),
  budget: z.enum(BUDGETS),
  timeline: z.enum(TIMES),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().max(254).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  company: z.string().trim().max(160).default(""),
  message: z.string().trim().max(5000).default(""),
  /** Honeypot: a field people never see. Bots fill it in. */
  website: z.string().max(500).default(""),
  /** How long the brief was open, measured in the browser. Real people take more than a few seconds. */
  elapsedMs: z.number().int().nonnegative().default(0),
});
export type InquiryInput = z.infer<typeof inquiryInput>;

/** Per sender: at most 5 briefs in 10 minutes and 20 in a day. */
const LIMITS = [
  { windowMs: 10 * 60_000, max: 5 },
  { windowMs: 24 * 60 * 60_000, max: 20 },
];
const MIN_FILL_MS = 3000;

/** Salted hash of the sender's IP. The raw IP is never stored. */
export const hashIp = (ip: string) => createHash("sha256").update(`${process.env.INQUIRY_IP_SALT ?? ""}:${ip}`).digest("hex");

export type StoreResult =
  | { status: "stored"; reference: string }
  | { status: "ignored"; reference: string } // looked automated: answer like success, store nothing
  | { status: "rate_limited" }
  | { status: "failed" };

/** Writes a validated brief to the database. The caller is the Contact page's Server Action. */
export async function storeInquiry(input: InquiryInput, sender: { ip: string; userAgent: string }): Promise<StoreResult> {
  if (input.website || input.elapsedMs < MIN_FILL_MS) {
    return { status: "ignored", reference: `BX-${createHash("sha1").update(input.email + Date.now()).digest("hex").slice(0, 8).toUpperCase()}` };
  }
  const db = createServiceClient();
  const ipHash = hashIp(sender.ip);

  for (const { windowMs, max } of LIMITS) {
    const since = new Date(Date.now() - windowMs).toISOString();
    const { count, error } = await db.from("inquiries").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
    if (error) return { status: "failed" };
    if ((count ?? 0) >= max) return { status: "rate_limited" };
  }

  const { data, error } = await db
    .from("inquiries")
    .insert({
      name: input.name,
      email: input.email,
      company: input.company || null,
      services: input.services,
      budget: input.budget,
      timeline: input.timeline,
      message: input.message || null,
      source: "contact_brief",
      ip_hash: ipHash,
      user_agent: sender.userAgent.slice(0, 400) || null,
    })
    .select("reference")
    .single();
  if (error || !data) {
    console.error("[inquiry] insert failed", error?.message);
    return { status: "failed" };
  }
  return { status: "stored", reference: data.reference };
}

/** Plain-text version of a brief, the same layout the original mailto email used. */
export function briefText(input: InquiryInput, reference?: string): string {
  const rows: [string, string][] = [
    ["Services", input.services.join(", ")], ["Budget", input.budget], ["Timeline", input.timeline], ["Name", input.name],
    ["Email", input.email], ["Company", input.company || "—"], ["About the project", input.message || "—"],
  ];
  return `New project brief (from brandlix website)${reference ? ` — ${reference}` : ""}\n\n` + rows.map(([k, v]) => `${k}: ${v}`).join("\n");
}

/**
 * Emails the studio about a new brief (and, if INQUIRY_SEND_ACK=1, thanks the sender).
 * Runs after the visitor already has their answer, so a slow or failing mail service never blocks them.
 * The acknowledgement is off by default: anyone can type any address into a public form.
 */
export async function notifyInquiry(input: InquiryInput, reference: string, adminUrl: string): Promise<void> {
  const notifyTo = process.env.INQUIRY_NOTIFY_TO ?? "";
  await sendEmail({
    to: notifyTo,
    subject: `New project brief: ${input.name} (${reference})`,
    text: `${briefText(input, reference)}\n\nOpen it in the admin: ${adminUrl}`,
    replyTo: input.email,
  });
  if (process.env.INQUIRY_SEND_ACK === "1") {
    await sendEmail({
      to: input.email,
      subject: `We have your brief (${reference})`,
      text: `Hi ${input.name},\n\nThank you for telling us about your project. ${SITE.replyNote}\n\nYour reference is ${reference}.\n\n— Brandlix`,
      replyTo: notifyTo || undefined,
    });
  }
}
