"use client";

import {
  Building2, CalendarDays, ChartColumn, ClipboardList, FileCheck2, FolderKanban, Inbox, LayoutDashboard,
  ListChecks, LogOut, Menu, MessagesSquare, Settings, Users, Wallet, X, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "./ui";
import { Wordmark } from "./Wordmark";

interface NavItem { label: string; icon: LucideIcon; href?: string; badgeKey?: "newInquiries" }

/** Sidebar navigation (brief §2). Items without a href are scheduled modules: shown, but not links. */
const NAV: { group: string; items: NavItem[] }[] = [
  { group: "Operations", items: [
    { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Staff & Freelancers", href: "/admin/staff", icon: Users },
    { label: "Clients", href: "/admin/clients", icon: Building2 },
    { label: "Projects", href: "/admin/projects", icon: FolderKanban },
    { label: "Tasks", href: "/admin/tasks", icon: ListChecks },
    { label: "Meetings & Calendar", href: "/admin/meetings", icon: CalendarDays },
    { label: "Files & Approvals", href: "/admin/files", icon: FileCheck2 },
    { label: "Payments", href: "/admin/payments", icon: Wallet },
    { label: "Team Communication", href: "/admin/messages", icon: MessagesSquare },
    { label: "Daily Work Reports", href: "/admin/daily-reports", icon: ClipboardList },
    { label: "Performance Reports", href: "/admin/reports", icon: ChartColumn },
  ] },
  { group: "Website", items: [{ label: "Inquiries", href: "/admin/inquiries", icon: Inbox, badgeKey: "newInquiries" }] },
  { group: "System", items: [{ label: "Settings", href: "/admin/settings", icon: Settings }] },
];

export function Sidebar({ admin, counts }: { admin: { name: string; email: string }; counts: { newInquiries: number } }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.body.style.overflow = "hidden";
    addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; removeEventListener("keydown", onKey); };
  }, [open]);

  const nav = (
    <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 py-3 [scrollbar-color:rgb(244_239_230/0.18)_transparent] [scrollbar-width:thin]">
      {NAV.map(({ group, items }) => (
        <div key={group} className="mb-3.5 last:mb-0">
          <p className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-stone">{group}</p>
          <ul className="grid gap-0.5">
            {items.map(({ label, href, icon: Icon, badgeKey }) => {
              const active = !!href && (pathname === href || pathname.startsWith(href + "/"));
              const count = badgeKey ? counts[badgeKey] : 0;
              const inner = (
                <>
                  <Icon aria-hidden className={cn("size-[17px] shrink-0", active ? "text-signal" : "text-stone")} />
                  <span className="truncate">{label}</span>
                  {count > 0 && <span className="ml-auto rounded-full bg-signal px-2 py-px text-[11px] font-bold text-ink">{count}</span>}
                  {!href && <span className="ml-auto text-[10px] font-semibold uppercase tracking-[0.12em] text-stone/70">Soon</span>}
                </>
              );
              return (
                <li key={label}>
                  {href ? (
                    <Link href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
                      className={cn("relative flex items-center gap-3 rounded-lg px-3 py-[7px] text-[13.5px] transition",
                        active ? "bg-ink-line font-semibold text-ivory" : "text-ivory/75 hover:bg-ink-line hover:text-ivory")}>
                      {active && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-signal" />}
                      {inner}
                    </Link>
                  ) : (
                    <span aria-disabled="true" title="Arrives in a later phase" className="flex cursor-default items-center gap-3 rounded-lg px-3 py-2 text-[14px] text-ivory/35">
                      {inner}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const account = (
    <div className="border-t border-ink-line px-4 py-3">
      <p className="truncate text-sm font-semibold text-ivory">{admin.name}</p>
      <p className="truncate text-xs text-stone">{admin.email}</p>
      <form action="/admin/auth/signout" method="post" className="mt-2">
        <button className="flex items-center gap-2 text-xs font-semibold text-ivory/70 transition hover:text-signal">
          <LogOut aria-hidden className="size-3.5" /> Sign out
        </button>
      </form>
    </div>
  );

  return (
    <>
      {/* desktop */}
      <aside className="sticky top-0 hidden h-dvh w-[264px] flex-col bg-ink text-ivory lg:flex print:!hidden">
        <Link href="/admin/dashboard" className="flex items-center gap-2.5 px-6 pb-2 pt-5"><Wordmark /><span className="mt-px rounded-full border border-ink-line px-1.5 py-px text-[10px] font-semibold uppercase leading-4 tracking-[0.16em] text-stone">admin</span></Link>
        {nav}
        {account}
      </aside>

      {/* mobile bar + drawer */}
      <div className="sticky top-0 z-30 flex items-center justify-between bg-ink px-5 py-3 text-ivory lg:hidden print:hidden">
        <Link href="/admin/dashboard"><Wordmark className="text-lg" /></Link>
        <button onClick={() => setOpen(true)} aria-expanded={open} aria-controls="admin-drawer" className="flex items-center gap-2 text-sm font-semibold">
          <Menu aria-hidden className="size-5" /> Menu
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu" id="admin-drawer">
          <button aria-label="Close menu" className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(300px,85vw)] flex-col bg-ink text-ivory">
            <div className="flex items-center justify-between px-6 pb-2 pt-5">
              <Wordmark />
              <button onClick={() => setOpen(false)} className="text-ivory/80 hover:text-ivory" aria-label="Close menu" autoFocus><X className="size-5" /></button>
            </div>
            {nav}
            {account}
          </div>
        </div>
      )}
    </>
  );
}
