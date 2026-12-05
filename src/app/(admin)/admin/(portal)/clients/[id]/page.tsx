import { FolderKanban, Mail, Pencil, Phone, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityCard, BackLink, DangerZone, DetailList } from "@/components/admin/common";
import { optionFor, PROJECT_CATEGORIES, PROJECT_STATUSES } from "@/components/admin/status";
import { Alert, Badge, buttonStyles, Card, CardHeader, cn, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { formatDate, formatINR, formatShortDate, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteClient } from "../actions";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { notice } = await searchParams;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: c }, { data: projects }, { data: activity }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("projects").select("id, code, name, category, status, deadline, budget_paise").eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("activity_logs").select("id, summary, created_at, actor:profiles(full_name)").eq("entity_type", "client").eq("entity_id", id).order("created_at", { ascending: false }).limit(15),
  ]);
  if (!c) notFound();
  const today = istDay();
  const list = projects ?? [];

  return (
    <>
      <BackLink href="/admin/clients">Clients</BackLink>
      {notice === "saved" && <Alert tone="success" className="mb-6">Saved.</Alert>}
      {notice === "delete-blocked" && <Alert tone="danger" className="mb-6">This client still has projects, so it can&apos;t be deleted.</Alert>}
      <PageHeader eyebrow="Client" title={c.company_name} description={`Added ${formatDate(c.created_at)}`}
        actions={
          <>
            <Link href={`/admin/clients/${id}/edit`} className={buttonStyles({ variant: "outline", size: "sm" })}><Pencil aria-hidden className="size-4" /> Edit</Link>
            <Link href={`/admin/projects/new?client=${id}`} className={buttonStyles({ variant: "signal", size: "sm" })}><Plus aria-hidden className="size-4" /> New project</Link>
          </>
        } />

      <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <Card>
          <CardHeader title="Projects" description={`${list.length} in total`} />
          {list.length ? (
            <ul className="divide-y divide-line">
              {list.map((p) => {
                const st = optionFor(PROJECT_STATUSES, p.status);
                const late = !!p.deadline && p.deadline < today && p.status !== "completed";
                return (
                  <li key={p.id}>
                    <Link href={`/admin/projects/${p.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-paper">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">{p.name}</p>
                        <p className="truncate text-xs text-muted">{p.code} · {optionFor(PROJECT_CATEGORIES, p.category).label}
                          {p.deadline ? <> · <span className={cn(late && "font-semibold text-danger")}>due {formatShortDate(p.deadline)}</span></> : null}
                          {p.budget_paise != null ? ` · ${formatINR(p.budget_paise)}` : ""}</p>
                      </div>
                      {late && <Badge tone="danger">Overdue</Badge>}
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState icon={<FolderKanban />} title="No projects yet"><Link href={`/admin/projects/new?client=${id}`} className="underline underline-offset-4">Create the first project</Link></EmptyState>}
        </Card>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Details" />
            <DetailList items={[
              ["Contact", c.contact_person],
              ["Email", c.email && <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline"><Mail aria-hidden className="size-3.5" />{c.email}</a>],
              ["Phone", c.phone && <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5"><Phone aria-hidden className="size-3.5" />{c.phone}</a>],
              ["Address", c.address && <span className="whitespace-pre-wrap">{c.address}</span>],
              ["Notes", c.notes && <span className="whitespace-pre-wrap">{c.notes}</span>],
            ]} />
          </Card>
          <ActivityCard items={activity ?? []} title="History" />
          <DangerZone action={deleteClient} id={id} noun="client"
            blocked={list.length ? "A client with projects can't be deleted. Their projects keep the link to this client." : undefined} />
        </div>
      </div>
    </>
  );
}
