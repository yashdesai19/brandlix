"use client";

import { CalendarClock, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type DragEvent } from "react";
import { optionFor, TASK_PRIORITIES, TASK_STATUSES, type TaskStatus } from "@/components/admin/status";
import { Alert, Badge, cn } from "@/components/admin/ui";
import type { TaskRow } from "@/lib/admin/tasks";
import { formatShortDate } from "@/lib/format";
import { moveTask } from "./actions";

type Columns = Record<TaskStatus, string[]>;

function toColumns(tasks: TaskRow[]): Columns {
  const cols = Object.fromEntries(TASK_STATUSES.map((s) => [s.value, [] as string[]])) as Columns;
  for (const t of [...tasks].sort((a, b) => a.position - b.position)) cols[t.status].push(t.id);
  return cols;
}

export function KanbanBoard({ tasks, today }: { tasks: TaskRow[]; today: string }) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const [cols, setCols] = useState<Columns>(() => toColumns(tasks));
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<{ status: TaskStatus; index: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const statusOf = (id: string, c: Columns) => (Object.keys(c) as TaskStatus[]).find((s) => c[s].includes(id))!;

  function commit(id: string, status: TaskStatus, index: number) {
    const before = cols;
    const next = Object.fromEntries(Object.entries(cols).map(([s, ids]) => [s, ids.filter((x) => x !== id)])) as Columns;
    const target = [...next[status]];
    target.splice(Math.min(index, target.length), 0, id);
    next[status] = target;
    if (statusOf(id, before) === status && before[status].join() === target.join()) return;
    setCols(next);
    setError(null);
    startTransition(async () => {
      const res = await moveTask(id, status, target);
      if (!res.ok) { setCols(before); setError(res.error); }
    });
  }

  /** Insertion index from the pointer position over a column's cards. */
  function indexAt(e: DragEvent<HTMLElement>, status: TaskStatus) {
    const cards = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-card]")].filter((el) => el.dataset.card !== dragging);
    const i = cards.findIndex((el) => { const r = el.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
    return { status, index: i === -1 ? cards.length : i };
  }

  return (
    <>
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}
      <p className="mb-3 text-xs text-muted">Drag cards between columns, or use a card&apos;s “Move to” menu.</p>
      <div className="-mx-5 overflow-x-auto px-5 pb-4 sm:mx-0 sm:px-0">
        <div className="grid min-w-[1100px] grid-cols-5 gap-3">
          {TASK_STATUSES.map((col) => {
            const ids = cols[col.value];
            const active = over?.status === col.value && dragging;
            return (
              <section key={col.value} aria-label={col.label} data-column={col.value}
                onDragOver={(e) => { if (!dragging) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; const o = indexAt(e, col.value); if (o.index !== over?.index || o.status !== over?.status) setOver(o); }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
                onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain") || dragging; const o = indexAt(e, col.value); setOver(null); setDragging(null); if (id) commit(id, col.value, o.index); }}
                className={cn("flex min-h-64 min-w-0 flex-col rounded-2xl border bg-ivory/60 p-2 transition", active ? "border-ink bg-ivory" : "border-line")}>
                <header className="flex items-center justify-between px-2 pb-2 pt-1">
                  <h2 className="text-[13px] font-semibold">{col.label}</h2>
                  <span className="rounded-full bg-white px-2 text-xs font-semibold tabular-nums text-muted">{ids.length}</span>
                </header>
                <ol className="grid content-start gap-2">
                  {ids.map((id, i) => {
                    const t = byId.get(id);
                    if (!t) return null;
                    const late = t.status !== "completed" && col.value !== "completed" && !!t.due_date && t.due_date < today;
                    const pr = optionFor(TASK_PRIORITIES, t.priority);
                    const people = t.task_assignees.map((a) => a.staff?.full_name).filter(Boolean);
                    return (
                      <li key={id} className="contents">
                        {active && over?.index === i && <div aria-hidden className="h-1 rounded-full bg-signal" />}
                        <article data-card={id} draggable
                          onDragStart={(e) => { e.dataTransfer.setData("text/plain", id); e.dataTransfer.effectAllowed = "move"; setDragging(id); }}
                          onDragEnd={() => { setDragging(null); setOver(null); }}
                          className={cn("min-w-0 cursor-grab rounded-xl border bg-white p-3 shadow-sm transition active:cursor-grabbing",
                            late ? "border-danger/40" : "border-line", dragging === id && "opacity-40")}>
                          <Link href={`/admin/tasks/${id}`} draggable={false} className="block text-sm font-semibold leading-snug hover:underline">{t.title}</Link>
                          <p className="mt-0.5 truncate text-xs text-muted">{t.project?.code} · {t.project?.name}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {t.priority !== "medium" && <Badge tone={pr.tone}>{pr.label}</Badge>}
                            {t.due_date && (
                              <span className={cn("inline-flex items-center gap-1 text-xs", late ? "font-semibold text-danger" : "text-muted")}>
                                <CalendarClock aria-hidden className="size-3.5" />{late ? "Overdue · " : ""}{formatShortDate(t.due_date)}
                              </span>
                            )}
                            {t.revision_count > 0 && <span className="inline-flex items-center gap-1 text-xs text-muted" title="Revision rounds"><RotateCcw aria-hidden className="size-3" />{t.revision_count}</span>}
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
                            <span className="truncate text-xs text-muted">{people.join(", ") || "Unassigned"}</span>
                            <select aria-label={`Move “${t.title}” to`} value={col.value}
                              onChange={(e) => commit(id, e.target.value as TaskStatus, cols[e.target.value as TaskStatus].length)}
                              className="h-7 max-w-24 shrink-0 rounded-md border border-line bg-white px-1 text-xs text-muted focus:border-ink focus:outline-none">
                              {TASK_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.value === col.value ? "Move to…" : s.label}</option>)}
                            </select>
                          </div>
                        </article>
                      </li>
                    );
                  })}
                  {active && over?.index === ids.filter((x) => x !== dragging).length && <li aria-hidden className="h-1 rounded-full bg-signal" />}
                </ol>
                {!ids.length && !active && <p className="px-2 py-6 text-center text-xs text-stone">No tasks</p>}
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
