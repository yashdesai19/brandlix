import { CalendarDays, ChevronLeft, ChevronRight, Plus, Video } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar, FilterSelect, listHref } from "@/components/admin/common";
import { Alert, Badge, buttonStyles, Card, cn, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/forms";
import { addDays, addMonths, dayOf, isDay, istMidnight, monthStart, weekStart } from "@/lib/admin/meetings";
import { projectOptions } from "@/lib/admin/projects";
import { formatDate, formatTime, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Meetings & Calendar" };

type View = "agenda" | "week" | "month";
const VIEWS: { value: View; label: string }[] = [{ value: "agenda", label: "Agenda" }, { value: "week", label: "Week" }, { value: "month", label: "Month" }];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const AGENDA_LIMIT = 100;

const dayLabel = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const noonUtc = (d: string) => new Date(`${d}T12:00:00Z`);

interface Meeting { id: string; title: string; starts_at: string; ends_at: string; meeting_url: string | null; project: { code: string; name: string } | null; meeting_participants: { count: number }[] }

export default async function MeetingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const view: View = sp.view === "week" || sp.view === "month" ? sp.view : "agenda";
  const today = istDay();
  const date = isDay(sp.date) ? sp.date : today;
  const project = isUuid(sp.project) ? sp.project : undefined;
  const past = view === "agenda" && sp.when === "past";
  const supabase = await createClient();

  // date range of the view
  let from: string, to: string | null;
  if (view === "week") { from = weekStart(date); to = addDays(from, 7); }
  else if (view === "month") {
    // whole weeks (Mon–Sun) covering the month: from the Monday on/before the 1st to the Monday after the last day's week
    const lastDay = addDays(addMonths(monthStart(date), 1), -1);
    from = weekStart(monthStart(date));
    to = addDays(weekStart(lastDay), 7);
  }
  else { from = today; to = null; }

  let query = supabase.from("meetings").select("id, title, starts_at, ends_at, meeting_url, project:projects(code, name), meeting_participants(count)");
  if (project) query = query.eq("project_id", project);
  if (past) query = query.lt("starts_at", istMidnight(today)).order("starts_at", { ascending: false }).limit(AGENDA_LIMIT);
  else {
    query = query.gte("starts_at", istMidnight(from));
    if (to) query = query.lt("starts_at", istMidnight(to));
    query = query.order("starts_at").limit(view === "agenda" ? AGENDA_LIMIT : 500);
  }
  const [{ data }, projects] = await Promise.all([query, projectOptions(supabase)]);
  const meetings = (data ?? []) as unknown as Meeting[];
  const byDay = new Map<string, Meeting[]>();
  for (const m of meetings) { const d = dayOf(m.starts_at); byDay.set(d, [...(byDay.get(d) ?? []), m]); }

  const base = { view: view === "agenda" ? undefined : view, project, when: past ? "past" : undefined };
  const href = (patch: Record<string, string | undefined>) => listHref("/admin/meetings", { ...base, date: view === "agenda" ? undefined : date, ...patch });
  const step = (n: number) => href({ date: view === "week" ? addDays(date, 7 * n) : addMonths(date, n) });
  const title = view === "month" ? monthLabel.format(noonUtc(monthStart(date)))
    : view === "week" ? `${formatDate(from)} – ${formatDate(addDays(from, 6))}`
    : past ? "Past meetings" : "Upcoming meetings";

  return (
    <>
      <PageHeader eyebrow="Operations" title="Meetings & Calendar" description="Client calls, reviews and internal meetings, with their links, notes and follow-ups. Times are in IST."
        actions={<Link href={`/admin/meetings/new${isDay(sp.date) ? `?date=${sp.date}` : ""}`} className={buttonStyles({ variant: "signal", size: "sm" })}><Plus aria-hidden className="size-4" /> Schedule meeting</Link>} />
      {sp.notice === "deleted" && <Alert tone="success" className="mb-4">Meeting deleted.</Alert>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Calendar view" className="flex rounded-full bg-white p-1 ring-1 ring-line">
          {VIEWS.map((v) => (
            <Link key={v.value} href={listHref("/admin/meetings", { view: v.value === "agenda" ? undefined : v.value, project, date: v.value === "agenda" ? undefined : date })}
              aria-current={view === v.value ? "page" : undefined}
              className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold transition", view === v.value ? "bg-ink text-ivory" : "text-muted hover:text-ink")}>{v.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {view === "agenda" ? (
            <Link href={listHref("/admin/meetings", { project, when: past ? undefined : "past" })} className={buttonStyles({ variant: "outline", size: "sm" })}>{past ? "Show upcoming" : "Show past"}</Link>
          ) : (
            <>
              <Link href={step(-1)} aria-label="Previous" className={buttonStyles({ variant: "outline", size: "sm" })}><ChevronLeft aria-hidden className="size-4" /></Link>
              <Link href={href({ date: undefined })} className={buttonStyles({ variant: "outline", size: "sm" })}>Today</Link>
              <Link href={step(1)} aria-label="Next" className={buttonStyles({ variant: "outline", size: "sm" })}><ChevronRight aria-hidden className="size-4" /></Link>
            </>
          )}
          <h2 className="ml-2 font-display text-lg font-semibold tracking-tight" aria-live="polite">{title}</h2>
        </div>
      </div>

      <FilterBar clearHref={listHref("/admin/meetings", { view: base.view, date: view === "agenda" ? undefined : date })} active={!!project}>
        {view !== "agenda" && <><input type="hidden" name="view" value={view} /><input type="hidden" name="date" value={date} /></>}
        {past && <input type="hidden" name="when" value="past" />}
        <FilterSelect name="project" label="Project" value={project ?? ""} options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} />
      </FilterBar>

      {view === "month" && <MonthGrid from={from} to={to!} month={date.slice(0, 7)} today={today} byDay={byDay} />}
      {view === "week" && <WeekGrid from={from} today={today} byDay={byDay} />}
      {view === "agenda" && (
        <Card className="overflow-hidden">
          {meetings.length ? (
            <div className="divide-y divide-line">
              {[...byDay.entries()].map(([day, list]) => (
                <section key={day} aria-label={dayLabel.format(noonUtc(day))}>
                  <h3 className={cn("bg-paper px-5 py-2 text-xs font-semibold uppercase tracking-[0.1em]", day === today ? "text-ink" : "text-muted")}>
                    {day === today ? "Today · " : ""}{dayLabel.format(noonUtc(day))}
                  </h3>
                  <ul className="divide-y divide-line">{list.map((m) => <MeetingRow key={m.id} m={m} />)}</ul>
                </section>
              ))}
            </div>
          ) : (
            <EmptyState icon={<CalendarDays />} title={past ? "No past meetings" : "Nothing scheduled"}>
              <Link href="/admin/meetings/new" className="underline underline-offset-4">Schedule a meeting</Link>
            </EmptyState>
          )}
        </Card>
      )}
    </>
  );
}

function MeetingRow({ m }: { m: Meeting }) {
  const people = m.meeting_participants[0]?.count ?? 0;
  return (
    <li className="group relative flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 transition hover:bg-paper">
      <div className="w-36 shrink-0 text-sm font-semibold tabular-nums">{formatTime(m.starts_at)} – {formatTime(m.ends_at)}</div>
      <div className="min-w-0 flex-1">
        <Link href={`/admin/meetings/${m.id}`} className="font-medium after:absolute after:inset-0 group-hover:underline">{m.title}</Link>
        <p className="truncate text-xs text-muted">{m.project ? `${m.project.code} · ${m.project.name} · ` : ""}{people} participant{people === 1 ? "" : "s"}</p>
      </div>
      {m.meeting_url && <a href={m.meeting_url} target="_blank" rel="noopener noreferrer" className="relative z-10 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline"><Video aria-hidden className="size-4" /> Join</a>}
    </li>
  );
}

function Chip({ m }: { m: Meeting }) {
  return (
    <Link href={`/admin/meetings/${m.id}`} title={`${formatTime(m.starts_at)} ${m.title}`}
      className="block truncate rounded-md bg-signal/25 px-1.5 py-0.5 text-[11px] leading-tight text-ink ring-1 ring-inset ring-signal/60 hover:bg-signal/40">
      <span className="font-semibold tabular-nums">{formatTime(m.starts_at).replace(/\s?(am|pm)$/i, (x) => x.trim().toLowerCase())}</span> {m.title}
    </Link>
  );
}

function MonthGrid({ from, to, month, today, byDay }: { from: string; to: string; month: string; today: string; byDay: Map<string, Meeting[]> }) {
  const days: string[] = [];
  for (let d = from; d < to; d = addDays(d, 1)) days.push(d);
  return (
    <Card className="overflow-hidden">
      {/* phones: all seven days fit; each day shows dots for its meetings and opens that week */}
      <div className="grid grid-cols-7">
        {WEEKDAYS.map((w) => <div key={w} className="border-b border-line bg-paper px-1 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-muted sm:px-2 sm:text-left sm:text-xs sm:tracking-[0.1em]">{w}</div>)}
        {days.map((d) => {
          const list = byDay.get(d) ?? [];
          const inMonth = d.startsWith(month);
          return (
            <div key={d} data-day={d} className={cn("min-h-16 min-w-0 border-b border-r border-line p-1 sm:min-h-28 sm:p-1.5 [&:nth-child(7n+7)]:border-r-0", !inMonth && "bg-paper/70")}>
              <Link href={`/admin/meetings/new?date=${d}`} title="Schedule a meeting on this day"
                className={cn("mb-1 inline-grid size-6 place-items-center rounded-full text-xs tabular-nums hover:bg-ivory", d === today ? "bg-ink font-semibold text-ivory hover:bg-ink" : inMonth ? "text-ink" : "text-stone")}>
                {Number(d.slice(8))}
              </Link>
              {list.length > 0 && (
                <Link href={`/admin/meetings?view=week&date=${d}`} aria-label={`${list.length} meeting${list.length === 1 ? "" : "s"}, open the week`}
                  className="flex flex-wrap gap-0.5 px-1 sm:hidden">
                  {list.slice(0, 4).map((m) => <span key={m.id} className="size-1.5 rounded-full bg-signal" />)}
                </Link>
              )}
              <div className="hidden gap-1 sm:grid">
                {list.slice(0, 3).map((m) => <Chip key={m.id} m={m} />)}
                {list.length > 3 && <Link href={`/admin/meetings?view=week&date=${d}`} className="px-1 text-[11px] font-semibold text-muted hover:text-ink">+{list.length - 3} more</Link>}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function WeekGrid({ from, today, byDay }: { from: string; today: string; byDay: Map<string, Meeting[]> }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid min-w-[840px] grid-cols-7 gap-2">
        {days.map((d, i) => {
          const list = byDay.get(d) ?? [];
          return (
            <section key={d} data-day={d} aria-label={dayLabel.format(noonUtc(d))} className={cn("min-h-64 rounded-2xl border bg-white p-2", d === today ? "border-ink" : "border-line")}>
              <header className="mb-2 flex items-baseline justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">{WEEKDAYS[i]}</span>
                <span className={cn("text-sm tabular-nums", d === today ? "font-semibold" : "text-muted")}>{Number(d.slice(8))}</span>
              </header>
              <ol className="grid gap-1.5">
                {list.map((m) => (
                  <li key={m.id}>
                    <Link href={`/admin/meetings/${m.id}`} className="block rounded-lg bg-ivory/70 p-2 text-xs transition hover:bg-ivory">
                      <span className="block font-semibold tabular-nums">{formatTime(m.starts_at)}</span>
                      <span className="block font-medium leading-snug">{m.title}</span>
                      {m.project && <span className="block truncate text-muted">{m.project.code}</span>}
                      {m.meeting_url && <Badge tone="info" className="mt-1">Link</Badge>}
                    </Link>
                  </li>
                ))}
              </ol>
              {!list.length && <Link href={`/admin/meetings/new?date=${d}`} className="block px-1 py-4 text-center text-xs text-stone hover:text-ink">+ Add</Link>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
