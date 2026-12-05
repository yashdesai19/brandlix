import { Megaphone, Pin } from "lucide-react";
import Link from "next/link";
import { Avatar, InlineDelete } from "@/components/admin/common";
import { Badge, cn } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/format";
import { deleteMessage, togglePin } from "./actions";

export interface MessageRow {
  id: string; kind: "note" | "announcement" | "comment"; body: string; pinned: boolean; created_at: string; updated_at: string;
  author: { full_name: string } | null;
  project: { id: string; code: string; name: string } | null;
  task: { id: string; title: string } | null;
}

export const MESSAGE_COLUMNS = "id, kind, body, pinned, created_at, updated_at, author:profiles(full_name), project:projects(id, code, name), task:tasks(id, title)";

const KIND = { note: ["Note", "neutral"], announcement: ["Announcement", "signal"], comment: ["Task comment", "info"] } as const;

/** The log: author, time, context links, pin and delete. */
export function MessageList({ messages, showContext = true, empty = "Nothing here yet." }: { messages: MessageRow[]; showContext?: boolean; empty?: string }) {
  if (!messages.length) return <p className="px-5 py-4 text-sm text-muted">{empty}</p>;
  return (
    <ol className="divide-y divide-line">
      {messages.map((m) => {
        const author = m.author?.full_name || "Admin";
        const [label, tone] = KIND[m.kind];
        return (
          <li key={m.id} data-message={m.id} className={cn("flex gap-3 px-5 py-4", m.pinned && "bg-signal/10")}>
            <Avatar name={author} size={32} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="font-semibold">{author}</span>
                <time className="text-xs text-stone" dateTime={m.created_at}>{formatDateTime(m.created_at)}</time>
                <Badge tone={tone}>{m.kind === "announcement" && <Megaphone aria-hidden className="size-3" />}{label}</Badge>
                {m.pinned && <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink"><Pin aria-hidden className="size-3" /> Pinned</span>}
              </div>
              {showContext && (m.project || m.task) && (
                <p className="mt-0.5 text-xs text-muted">
                  {m.project && <Link href={`/admin/projects/${m.project.id}`} className="hover:underline">{m.project.code} · {m.project.name}</Link>}
                  {m.task && <> · <Link href={`/admin/tasks/${m.task.id}`} className="hover:underline">{m.task.title}</Link></>}
                </p>
              )}
              <p className="mt-1.5 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{m.body}</p>
              <div className="mt-1.5 -ml-2 flex flex-wrap items-start gap-1 text-xs">
                {m.kind === "announcement" && (
                  <form action={togglePin}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="pinned" value={m.pinned ? "no" : "yes"} />
                    <button className="rounded-full px-2 py-1 font-semibold text-muted transition hover:bg-paper hover:text-ink">{m.pinned ? "Unpin" : "Pin"}</button>
                  </form>
                )}
                <InlineDelete action={deleteMessage} fields={{ id: m.id }} label="Delete" confirmLabel="Delete message" />
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
