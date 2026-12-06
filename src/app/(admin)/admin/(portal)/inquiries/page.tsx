import { Download, Inbox, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { INQUIRY_STATUSES, inquiryStatus } from "@/components/admin/status";
import { Badge, buttonStyles, Card, cn, EmptyState, Input, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { filteredInquiries, parseInquiryFilters, type InquiryFilters } from "@/lib/admin/inquiries";
import { formatDate, timeAgo } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Inquiries" };
const PAGE_SIZE = 25;

interface Row { id: string; reference: string; name: string; email: string; company: string | null; services: string[]; budget: string | null; timeline: string | null; status: string; created_at: string }

export default async function InquiriesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  await requireAdmin();
  const f = parseInquiryFilters(await searchParams);
  const supabase = await createClient();

  const fromRow = (f.page - 1) * PAGE_SIZE;
  const [list, ...counts] = await Promise.all([
    filteredInquiries(supabase, f, "id, reference, name, email, company, services, budget, timeline, status, created_at", true)
      .order("created_at", { ascending: false }).range(fromRow, fromRow + PAGE_SIZE - 1),
    filteredInquiries(supabase, { status: "all", q: f.q }, "id", true).limit(0),
    ...INQUIRY_STATUSES.map((s) => filteredInquiries(supabase, { status: s.value, q: f.q }, "id", true).limit(0)),
  ]);
  const rows = (list.data ?? []) as unknown as Row[];
  const total = list.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const tabs = [{ value: "all", label: "All", count: counts[0].count ?? 0 }, ...INQUIRY_STATUSES.map((s, i) => ({ value: s.value, label: s.label, count: counts[i + 1].count ?? 0 }))];

  const href = (patch: Partial<InquiryFilters>) => {
    const next = { ...f, ...patch };
    const p = new URLSearchParams();
    if (next.status !== "all") p.set("status", next.status);
    if (next.q) p.set("q", next.q);
    if (next.page > 1) p.set("page", String(next.page));
    const s = p.toString();
    return `/admin/inquiries${s ? `?${s}` : ""}`;
  };
  if ((f.page > pages && total > 0) || list.error?.code === "PGRST103") redirect(href({ page: 1 }));
  const exportHref = `/admin/inquiries/export${href({ page: 1 }).replace("/admin/inquiries", "")}`;

  return (
    <>
      <PageHeader eyebrow="Website" title="Inquiries" description="Project briefs sent from the Contact page. New ones are also emailed to the studio when email is set up."
        actions={<a href={exportHref} className={buttonStyles({ variant: "outline", size: "sm" })}><Download aria-hidden className="size-4" /> Export CSV</a>} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-1.5">
          {tabs.map((t) => {
            const active = f.status === t.value;
            return (
              <Link key={t.value} href={href({ status: t.value as InquiryFilters["status"], page: 1 })} aria-current={active ? "page" : undefined}
                className={cn("rounded-full px-3.5 py-1.5 text-sm font-medium transition", active ? "bg-ink text-ivory" : "bg-white text-muted ring-1 ring-line hover:text-ink")}>
                {t.label} <span className={cn("ml-1 tabular-nums", active ? "text-signal" : "text-stone")}>{t.count}</span>
              </Link>
            );
          })}
        </nav>
        <form className="relative w-full sm:w-72" role="search">
          {f.status !== "all" && <input type="hidden" name="status" value={f.status} />}
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone" />
          <Input name="q" defaultValue={f.q} placeholder="Search name, email, company…" aria-label="Search inquiries" className="h-10 pl-9" />
        </form>
      </div>

      <Card className="overflow-hidden">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-line bg-paper text-xs uppercase tracking-[0.08em] text-muted">
                <tr><th className="px-5 py-3 font-semibold">Received</th><th className="px-5 py-3 font-semibold">From</th><th className="px-5 py-3 font-semibold">Services</th><th className="px-5 py-3 font-semibold">Budget</th><th className="px-5 py-3 font-semibold">Timeline</th><th className="px-5 py-3 font-semibold">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => {
                  const st = inquiryStatus(r.status);
                  return (
                    <tr key={r.id} className="group relative transition hover:bg-paper">
                      <td className="whitespace-nowrap px-5 py-3.5 text-muted"><span title={formatDate(r.created_at)}>{timeAgo(r.created_at)}</span></td>
                      <td className="px-5 py-3.5">
                        <Link href={`/admin/inquiries/${r.id}`} className="font-semibold after:absolute after:inset-0 group-hover:underline">{r.name}</Link>
                        <p className="text-xs text-muted">{r.company ? `${r.company} · ` : ""}{r.email}</p>
                      </td>
                      <td className="max-w-[260px] px-5 py-3.5 text-muted">{r.services.join(", ")}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-muted">{r.budget ?? "—"}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-muted">{r.timeline ?? "—"}</td>
                      <td className="px-5 py-3.5"><Badge tone={st.tone}>{st.label}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Inbox />} title={f.q || f.status !== "all" ? "No inquiries match" : "No inquiries yet"}>
            {f.q || f.status !== "all" ? <Link href="/admin/inquiries" className="underline underline-offset-4">Clear filters</Link> : "Briefs sent from the website's Contact page appear here."}
          </EmptyState>
        )}
      </Card>

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm text-muted">
          <span>Page {f.page} of {pages} · {total} inquiries</span>
          <div className="flex gap-2">
            {f.page > 1 && <Link className={buttonStyles({ variant: "outline", size: "sm" })} href={href({ page: f.page - 1 })}>Previous</Link>}
            {f.page < pages && <Link className={buttonStyles({ variant: "outline", size: "sm" })} href={href({ page: f.page + 1 })}>Next</Link>}
          </div>
        </nav>
      )}
    </>
  );
}
