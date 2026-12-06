import type { Metadata } from "next";
import { FilterBar, FilterSearch, FilterSelect, listHref, Pagination, redirectIfPastEnd } from "@/components/admin/common";
import { Card, CardHeader, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { cleanSearch, isUuid, parsePage } from "@/lib/admin/forms";
import { projectOptions } from "@/lib/admin/projects";
import { createClient } from "@/lib/supabase/server";
import { Composer } from "./Composer";
import { MESSAGE_COLUMNS, MessageList, type MessageRow } from "./MessageList";

export const metadata: Metadata = { title: "Team Communication" };
const PAGE_SIZE = 40;
const KINDS = [{ value: "note", label: "Notes" }, { value: "announcement", label: "Announcements" }, { value: "comment", label: "Task comments" }];

export default async function MessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const f = {
    kind: KINDS.find((k) => k.value === sp.kind)?.value,
    project: isUuid(sp.project) ? sp.project : undefined,
    q: cleanSearch(sp.q),
    page: parsePage(sp.page),
  };
  const supabase = await createClient();
  let query = supabase.from("messages").select(MESSAGE_COLUMNS, { count: "exact" });
  if (f.kind) query = query.eq("kind", f.kind as "note" | "announcement" | "comment");
  if (f.project) query = query.eq("project_id", f.project);
  if (f.q) query = query.ilike("body", `%${f.q}%`);
  const fromRow = (f.page - 1) * PAGE_SIZE;
  const [{ data, count, error }, pinned, projects] = await Promise.all([
    query.order("created_at", { ascending: false }).range(fromRow, fromRow + PAGE_SIZE - 1),
    supabase.from("messages").select(MESSAGE_COLUMNS).eq("pinned", true).order("created_at", { ascending: false }).limit(5),
    projectOptions(supabase),
  ]);
  redirectIfPastEnd(error, listHref("/admin/messages", { kind: f.kind, project: f.project, q: f.q }));
  const filtered = !!(f.kind || f.project || f.q);
  const total = count ?? 0;

  return (
    <>
      <PageHeader eyebrow="Operations" title="Team Communication"
        description="Internal notes, announcements and task comments, with who wrote them and when. Admin-only in version 1." />

      <FilterBar clearHref="/admin/messages" active={filtered}>
        <FilterSearch value={f.q} placeholder="Search messages" />
        <FilterSelect name="kind" label="Type" value={f.kind ?? ""} options={KINDS} />
        <FilterSelect name="project" label="Project" value={f.project ?? ""} options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} />
      </FilterBar>
      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader title="History" description={`${total} message${total === 1 ? "" : "s"}${filtered ? " match" : ""}`} />
            <MessageList messages={(data ?? []) as unknown as MessageRow[]} empty={filtered ? "No messages match." : "No messages yet. Post the first note."} />
          </Card>
          <Pagination page={f.page} pages={Math.max(1, Math.ceil(total / PAGE_SIZE))} total={total} noun="messages"
            href={(page) => listHref("/admin/messages", { kind: f.kind, project: f.project, q: f.q, page })} />
        </div>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader title="New message" />
            <div className="p-5"><Composer projects={projects} placeholder="Share an update, a decision or a reminder…" /></div>
          </Card>
          {!!pinned.data?.length && (
            <Card>
              <CardHeader title="Pinned" />
              <MessageList messages={pinned.data as unknown as MessageRow[]} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
