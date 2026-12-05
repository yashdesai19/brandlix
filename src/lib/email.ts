import "server-only";

export type EmailResult = "sent" | "skipped" | "failed";

/**
 * Sends a plain-text email through Resend (https://resend.com) when RESEND_API_KEY and EMAIL_FROM
 * are set; otherwise does nothing. EMAIL_FROM must use a domain verified in Resend.
 */
export async function sendEmail(message: { to: string; subject: string; text: string; replyTo?: string }): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from || !message.to) return "skipped";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text, reply_to: message.replyTo }),
    });
    if (!res.ok) {
      console.error(`[email] Resend responded ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
      return "failed";
    }
    return "sent";
  } catch (err) {
    console.error("[email] could not reach Resend", err);
    return "failed";
  }
}
