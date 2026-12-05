import { ArrowLeft, Mail, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { inquiryStatus } from "@/components/admin/status";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Badge, buttonStyles, Card, CardHeader, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formatDateTime, timeAgo } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteInquiry, markSpam } from "./actions";
import { InquiryForm } from "./InquiryForm";

export const metadata: Metadata = { title: "Inquiry" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InquiryPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: q }, { data: history }] = await Promise.all([
    supabase.from("inquiries").select("*").eq("id", id).maybeSingle(),
    supabase.from("activity_logs").select("id, summary, created_at, actor:profiles(full_name)").eq("entity_type", "inquiry").eq("entity_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  if (!q) notFound();

  const st = inquiryStatus(q.status);
  const replySubject = encodeURIComponent(`Re: your project brief (${q.reference})`);
  const details: [string, string][] = [
    ["Services", q.services.join(", ") || "—"], ["Budget", q.budget ?? "—"], ["Timeline", q.timeline ?? "—"],
    ["Company", q.company ?? "—"], ["Package", q.package ?? "—"], ["Source", q.source === "contact_brief" ? "Contact page brief" : q.source],
  ];

  return (
    <>
      <Link href="/admin/inquiries" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft aria-hidden className="size-4" /> All inquiries</Link>
      <PageHeader eyebrow={<span className="flex items-center gap-2">{q.reference} <Badge tone={st.tone}>{st.label}</Badge></span>}
        title={q.name} description={`Received ${formatDateTime(q.created_at)} (${timeAgo(q.created_at)})`}
        actions={<a href={`mailto:${q.email}?subject=${replySubject}`} className={buttonStyles({ variant: "signal" })}><Mail aria-hidden className="size-4" /> Reply by email</a>} />

      <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Brief" />
            <dl className="grid gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-[160px_1fr]">
              <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Email</dt>
              <dd><a href={`mailto:${q.email}`} className="underline-offset-4 hover:underline">{q.email}</a></dd>
              {q.phone && <><dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">Phone</dt><dd><a href={`tel:${q.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5"><Phone aria-hidden className="size-3.5" />{q.phone}</a></dd></>}
              {details.map(([k, v]) => <div key={k} className="contents"><dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">{k}</dt><dd>{v}</dd></div>)}
              <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">About the project</dt>
              <dd className="whitespace-pre-wrap leading-relaxed">{q.message || "—"}</dd>
            </dl>
          </Card>

          <Card>
            <CardHeader title="History" />
            {history?.length ? (
              <ol className="px-5 py-3">
                {history.map((h) => (
                  <li key={h.id} className="flex gap-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">{h.summary}{h.actor?.full_name ? <span className="text-muted"> · {h.actor.full_name}</span> : null}</span>
                    <time className="shrink-0 text-xs text-stone" dateTime={h.created_at}>{formatDateTime(h.created_at)}</time>
                  </li>
                ))}
              </ol>
            ) : <p className="px-5 py-4 text-sm text-muted">No history yet.</p>}
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Follow-up" />
            <div className="p-5"><InquiryForm id={q.id} status={q.status} notes={q.admin_notes ?? ""} /></div>
          </Card>
          <Card>
            <CardHeader title="Clean up" />
            <div className="grid gap-4 p-5">
              {q.status !== "spam" && (
                <form action={markSpam}>
                  <input type="hidden" name="id" value={q.id} />
                  <SubmitButton variant="outline" size="sm" pendingLabel="Marking…">Mark as spam</SubmitButton>
                </form>
              )}
              <form action={deleteInquiry} className="grid gap-3 border-t border-line pt-4">
                <input type="hidden" name="id" value={q.id} />
                <label className="flex items-start gap-2 text-sm text-muted">
                  <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4 accent-[#b2401f]" />
                  Delete this inquiry permanently. This can&apos;t be undone.
                </label>
                <SubmitButton variant="danger" size="sm" pendingLabel="Deleting…" className="justify-self-start">Delete inquiry</SubmitButton>
              </form>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
