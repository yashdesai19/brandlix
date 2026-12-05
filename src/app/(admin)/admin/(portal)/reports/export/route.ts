import { NextResponse, type NextRequest } from "next/server";
import { optionFor, PROJECT_STATUSES } from "@/components/admin/status";
import { getAdminSession } from "@/lib/admin/auth";
import { buildReport, parsePeriod } from "@/lib/admin/reports";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/** Spreadsheet-safe cell: quoted, and formulas neutralised. */
const cell = (value: unknown) => {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
const rupees = (paise: number) => (paise / 100).toFixed(2);

/** CSV exports of the performance report (brief §3.10): projects, staff workload, freelancer costs. */
export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session || session === "no-access") return new NextResponse("Not allowed", { status: 403 });
  const sp = Object.fromEntries(request.nextUrl.searchParams);
  const type = sp.type === "staff" || sp.type === "costs" ? sp.type : "projects";
  const { from, to } = parsePeriod(sp);
  const supabase = await createClient();
  const r = await buildReport(supabase, from, to);

  let header: string[];
  let rows: unknown[][];
  if (type === "projects") {
    header = ["Project ID", "Project", "Client", "Status", "Deadline", "Overdue", "Created", "Completed", "Days to complete"];
    rows = r.projects.list.map((p) => [p.code, p.name, p.client, optionFor(PROJECT_STATUSES, p.status).label, p.deadline ? formatDate(p.deadline) : "", p.overdue ? "Yes" : "No",
      formatDate(p.createdDay), p.completedDay ? formatDate(p.completedDay) : "", p.daysToComplete ?? ""]);
  } else if (type === "staff") {
    header = ["Person", "Work type", "Status", "Active projects", "Open tasks", "Overdue tasks", `Tasks completed ${from} to ${to}`, "Hours reported"];
    rows = r.staff.map((s) => [s.name, s.workType === "freelance" ? "Freelance" : "Full-time", s.status, s.activeProjects, s.openTasks, s.overdueTasks, s.completedTasks, s.hours]);
  } else {
    header = ["Person", "Work type", `Work value (₹) ${from} to ${to}`, `Paid (₹) ${from} to ${to}`, "Balance owed today (₹)"];
    rows = r.staff.filter((s) => s.grossPaise || s.paidPaise || s.balancePaise).map((s) => [s.name, s.workType === "freelance" ? "Freelance" : "Full-time", rupees(s.grossPaise), rupees(s.paidPaise), rupees(s.balancePaise)]);
    rows.push(["Total", "", rupees(r.costs.grossPaise), rupees(r.costs.paidPaise), rupees(r.costs.balancePaise)]);
  }
  const body = "﻿" + [header, ...rows].map((line) => line.map(cell).join(",")).join("\r\n");
  return new NextResponse(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="brandlix-${type}-${from}-to-${to}.csv"`,
      "cache-control": "no-store",
    },
  });
}
