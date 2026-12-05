"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { inquiryInput, notifyInquiry, storeInquiry } from "@/lib/inquiry";
import { hasServiceCredentials } from "@/lib/supabase/service";

export type SubmitBriefResult = { ok: true; reference: string } | { ok: false; message: string };

/**
 * Receives the Contact page brief: validates it, filters obvious bots, rate-limits by sender,
 * stores it, and (after answering the visitor) emails the studio if email is configured.
 */
export async function submitBrief(raw: unknown): Promise<SubmitBriefResult> {
  if (!hasServiceCredentials()) return { ok: false, message: "Sending online isn't available right now." };
  const parsed = inquiryInput.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Some answers look incomplete. Please go back and check them." };

  const h = await headers();
  // Behind Vercel or another trusted proxy the first x-forwarded-for entry is the visitor.
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  const result = await storeInquiry(parsed.data, { ip, userAgent: h.get("user-agent") ?? "" });

  if (result.status === "rate_limited") return { ok: false, message: "You've sent several briefs in a short time. Please wait a few minutes, or email us instead." };
  if (result.status === "failed") return { ok: false, message: "We couldn't send your brief just now." };
  if (result.status === "stored") {
    const site = process.env.NEXT_PUBLIC_SITE_URL || h.get("origin") || "";
    const { reference } = result;
    after(() => notifyInquiry(parsed.data, reference, `${site}/admin/inquiries`));
  }
  return { ok: true, reference: result.reference };
}
