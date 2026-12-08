import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { formatDateTime } from "@/lib/format";
import { SubmitButton } from "./SubmitButton";
import { buttonStyles, Card, CardHeader, cn } from "./ui";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
      <ArrowLeft aria-hidden className="size-4" /> {children}
    </Link>
  );
}

/** Build a list URL from the current filters plus a change; empty / default values are left out. */
export function listHref(base: string, current: Record<string, string | number | undefined>, patch: Record<string, string | number | undefined> = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...current, ...patch })) {
    if (v === undefined || v === "" || v === "all" || (k === "page" && Number(v) <= 1)) continue;
    p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

export function Pagination({ page, pages, total, noun, href }: { page: number; pages: number; total: number; noun: string; href: (page: number) => string }) {
  // a page number past the end (old link, records deleted since) goes to the last page instead of
  // an empty list that looks like there are no records at all
  if (page > pages && total > 0) redirect(href(pages));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm text-muted">
      <span>Page {page} of {pages} · {total} {noun}</span>
      <div className="flex gap-2">
        {page > 1 && <Link className={buttonStyles({ variant: "outline", size: "sm" })} href={href(page - 1)}>Previous</Link>}
        {page < pages && <Link className={buttonStyles({ variant: "outline", size: "sm" })} href={href(page + 1)}>Next</Link>}
      </div>
    </nav>
  );
}

/** A GET form of filters: works without JavaScript, keeps the URL shareable. */
export function FilterBar({ children, clearHref, active }: { children: ReactNode; clearHref: string; active: boolean }) {
  return (
    <form role="search" className="mb-4 grid grid-cols-2 items-end gap-2 rounded-2xl border border-line bg-white p-3 max-sm:[&_input]:w-full max-sm:[&_input]:min-w-0 max-sm:[&_label]:min-w-0 max-sm:[&_select]:w-full max-sm:[&_select]:min-w-0 sm:flex sm:flex-wrap">
      {children}
      <button className={buttonStyles({ variant: "primary", size: "sm" })}>Apply</button>
      {active && <Link href={clearHref} className={buttonStyles({ variant: "ghost", size: "sm" })}>Clear</Link>}
    </form>
  );
}

export function FilterSelect({ name, label, value, options, allLabel = "All" }: { name: string; label: string; value: string; options: { value: string; label: string }[]; allLabel?: string }) {
  return (
    <label className="grid gap-1 text-xs font-semibold text-muted">
      {label}
      <select name={name} defaultValue={value} className="h-9 min-w-36 rounded-lg border border-line bg-white px-2.5 text-sm font-normal text-ink focus:border-ink focus:outline-none">
        <option value="">{allLabel}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function FilterSearch({ value, placeholder, label = "Search" }: { value: string; placeholder: string; label?: string }) {
  return (
    <label className="col-span-2 grid min-w-52 flex-1 gap-1 text-xs font-semibold text-muted">
      {label}
      <input name="q" defaultValue={value} placeholder={placeholder} className="h-9 rounded-lg border border-line bg-white px-3 text-sm font-normal text-ink placeholder:text-stone focus:border-ink focus:outline-none" />
    </label>
  );
}

export const thClass = "px-5 py-3 font-semibold";
export const tdClass = "px-5 py-3.5";

export function TableHead({ columns }: { columns: string[] }) {
  return (
    <thead className="border-b border-line bg-paper text-xs uppercase tracking-[0.08em] text-muted">
      <tr>{columns.map((c) => <th key={c} className={thClass}>{c}</th>)}</tr>
    </thead>
  );
}

/** Two-column definition list for detail pages. Empty values show a dash. */
export function DetailList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-5 gap-y-3.5 px-5 py-5 sm:grid-cols-[112px_1fr]">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="pt-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{k}</dt>
          <dd className="min-w-0 break-words text-[15px]">{v === null || v === undefined || v === "" || v === false ? <span className="text-stone">—</span> : v}</dd>
        </div>
      ))}
    </dl>
  );
}

export const initials = (name: string) => name.replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

export function Avatar({ name, url, size = 36, className }: { name: string; url?: string | null; size?: number; className?: string }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage
    <img src={url} alt="" width={size} height={size} style={style} className={cn("shrink-0 rounded-full object-cover", className)} />
  ) : (
    <span aria-hidden style={style} className={cn("grid shrink-0 place-items-center rounded-full bg-ivory-deep font-semibold text-ink", className)}>{initials(name)}</span>
  );
}

/** Small stacked avatars + names, for "assigned to" columns. */
export function PeopleList({ people, empty = "Unassigned" }: { people: { id: string; full_name: string }[]; empty?: string }) {
  if (!people.length) return <span className="text-stone">{empty}</span>;
  return (
    <span className="flex items-center gap-2">
      <span className="flex -space-x-1.5">{people.slice(0, 3).map((p) => <Avatar key={p.id} name={p.full_name} size={24} className="ring-2 ring-white" />)}</span>
      <span className="truncate text-muted">{people.map((p) => p.full_name).join(", ")}</span>
    </span>
  );
}

export function ActivityCard({ items, title = "Activity" }: { items: { id: number; summary: string; created_at: string; actor?: { full_name: string } | null }[]; title?: string }) {
  return (
    <Card>
      <CardHeader title={title} />
      {items.length ? (
        <ol className="px-5 py-3">
          {items.map((h) => (
            <li key={h.id} className="flex gap-3 py-2 text-sm">
              <span className="min-w-0 flex-1">{h.summary}{h.actor?.full_name ? <span className="text-muted"> · {h.actor.full_name}</span> : null}</span>
              <time className="shrink-0 text-xs text-stone" dateTime={h.created_at}>{formatDateTime(h.created_at)}</time>
            </li>
          ))}
        </ol>
      ) : <p className="px-5 py-4 text-sm text-muted">No activity yet.</p>}
    </Card>
  );
}

/** Permanent delete behind a confirmation checkbox. `blocked` explains why it isn't possible. */
export function DangerZone({ action, id, noun, blocked, children }: { action: (fd: FormData) => Promise<void>; id: string; noun: string; blocked?: string; children?: ReactNode }) {
  return (
    <Card>
      <CardHeader title="Delete" />
      <div className="grid gap-3 p-5">
        {children}
        {blocked ? <p className="text-sm text-muted">{blocked}</p> : (
          <form action={action} className="grid gap-3">
            <input type="hidden" name="id" value={id} />
            <label className="flex items-start gap-2 text-sm text-muted">
              <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4 accent-[#b2401f]" />
              Delete this {noun} permanently. This can&apos;t be undone.
            </label>
            <SubmitButton variant="danger" size="sm" pendingLabel="Deleting…" className="justify-self-start">Delete {noun}</SubmitButton>
          </form>
        )}
      </div>
    </Card>
  );
}

/** A small "Remove" link that opens a confirm-and-delete control (for rows inside lists). */
export function InlineDelete({ action, fields, label = "Remove", confirmLabel = "Delete" }: {
  action: (fd: FormData) => Promise<void>; fields: Record<string, string>; label?: string; confirmLabel?: string;
}) {
  return (
    <details className="group text-xs" data-inline-delete>
      <summary className="inline-flex cursor-pointer list-none items-center rounded-full px-2 py-1 font-semibold text-muted transition hover:bg-danger/10 hover:text-danger group-open:text-danger [&::-webkit-details-marker]:hidden">{label}</summary>
      <form action={action} className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg bg-danger/5 px-2.5 py-2">
        {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <label className="flex items-center gap-1.5 text-muted"><input type="checkbox" name="confirm" value="yes" required className="size-3.5 accent-[#b2401f]" /> I&apos;m sure</label>
        <SubmitButton variant="danger" size="sm" pendingLabel="…" className="h-7 px-3 text-xs">{confirmLabel}</SubmitButton>
      </form>
    </details>
  );
}

/**
 * A list query for a page past the end fails with PostgREST's "range not satisfiable" (PGRST103) and no
 * count. Send the visitor to the first page instead of showing "no records yet".
 */
export function redirectIfPastEnd(error: { code?: string } | null | undefined, firstPageHref: string) {
  if (error?.code === "PGRST103") redirect(firstPageHref);
}
