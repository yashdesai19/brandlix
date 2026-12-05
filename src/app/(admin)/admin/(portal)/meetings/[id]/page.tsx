import { Mail, Pencil, Video } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityCard, Avatar, BackLink, DangerZone, DetailList } from "@/components/admin/common";
import { Alert, Badge, buttonStyles, Card, CardHeader, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { formatDate, formatTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteMeeting } from "../actions";
import { NotesForm } from "./NotesForm";

export const metadata: Metadata = { title: "Meeting" };

export default async function MeetingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { notice } = await searchParams;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: m }, { data: activity }] = await Promise.all([
    supabase.from("meetings").select("*, project:projects(id, code, name), meeting_participants(id, guest_name, guest_email, staff:staff(id, full_name, email), client:clients(id, company_name, contact_person, email))").eq("id", id).maybeSingle(),
    supabase.from("activity_logs").select("id, summary, created_at, actor:profiles(full_name)").eq("entity_id", id).order("created_at", { ascending: false }).limit(15),
  ]);
  if (!m) notFound();
  const past = new Date(m.ends_at) < new Date();
  const parts = m.meeting_participants;
  const emails = [...new Set(parts.map((p) => p.staff?.email ?? p.client?.email ?? p.guest_email).filter((e): e is string => !!e))];

  return (
    <>
      <BackLink href="/admin/meetings">Meetings</BackLink>
      {notice === "saved" && <Alert tone="success" className="mb-6">Saved.</Alert>}
      {notice === "people-failed" && <Alert tone="warning" className="mb-6">Meeting saved, but the participants couldn&apos;t be updated. Try again from Edit.</Alert>}
      <PageHeader
        eyebrow={<span className="flex items-center gap-2">Meeting {past ? <Badge tone="muted">Past</Badge> : <Badge tone="signal">Upcoming</Badge>}</span>}
        title={m.title}
        description={`${formatDate(m.starts_at)} · ${formatTime(m.starts_at)} – ${formatTime(m.ends_at)} IST`}
        actions={
          <>
            {m.meeting_url && <a href={m.meeting_url} target="_blank" rel="noopener noreferrer" className={buttonStyles({ variant: "signal", size: "sm" })}><Video aria-hidden className="size-4" /> Join</a>}
            {emails.length > 0 && <a href={`mailto:${emails.join(",")}?subject=${encodeURIComponent(m.title)}`} className={buttonStyles({ variant: "outline", size: "sm" })}><Mail aria-hidden className="size-4" /> Email participants</a>}
            <Link href={`/admin/meetings/${id}/edit`} className={buttonStyles({ variant: "outline", size: "sm" })}><Pencil aria-hidden className="size-4" /> Edit</Link>
          </>
        } />

      <div className="grid items-start gap-6 xl:grid-cols-[1.3fr_1fr] [&>*]:min-w-0">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Details" />
            <DetailList items={[
              ["Project", m.project && <Link href={`/admin/projects/${m.project.id}`} className="underline-offset-4 hover:underline">{m.project.code} · {m.project.name}</Link>],
              ["Link", m.meeting_url && <a href={m.meeting_url} target="_blank" rel="noopener noreferrer" className="break-all text-info underline-offset-4 hover:underline">{m.meeting_url}</a>],
              ["Agenda", m.agenda && <span className="whitespace-pre-wrap">{m.agenda}</span>],
            ]} />
          </Card>
          <Card>
            <CardHeader title="Notes & follow-ups" description="Add them during or after the meeting." />
            <NotesForm id={id} notes={m.notes ?? ""} followUps={m.follow_ups ?? ""} />
          </Card>
        </div>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="Participants" description={`${parts.length} invited`} />
            {parts.length ? (
              <ul className="divide-y divide-line">
                {parts.map((p) => {
                  const name = p.staff?.full_name ?? p.client?.contact_person ?? p.client?.company_name ?? p.guest_name ?? p.guest_email ?? "";
                  const sub = p.staff ? "Team" : p.client ? `Client · ${p.client.company_name}` : `Guest · ${p.guest_email}`;
                  const href = p.staff ? `/admin/staff/${p.staff.id}` : p.client ? `/admin/clients/${p.client.id}` : null;
                  const body = (<><Avatar name={name} size={30} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{name}</span><span className="block truncate text-xs text-muted">{sub}</span></span></>);
                  return <li key={p.id}>{href ? <Link href={href} className="flex items-center gap-3 px-5 py-3 transition hover:bg-paper">{body}</Link> : <div className="flex items-center gap-3 px-5 py-3">{body}</div>}</li>;
                })}
              </ul>
            ) : <p className="px-5 py-4 text-sm text-muted">Nobody added yet.</p>}
          </Card>
          <ActivityCard items={activity ?? []} title="History" />
          <DangerZone action={deleteMeeting} id={id} noun="meeting" />
        </div>
      </div>
    </>
  );
}
