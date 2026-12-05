import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/admin/auth";
import { filteredInquiries, parseInquiryFilters } from "@/lib/admin/inquiries";
import { formatDateTime, istDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

interface Row { reference: string; created_at: string; status: string; name: string; email: string; company: string | null; services: string[]; budget: string | null; timeline: string | null; message: string | null; admin_notes: string | null }

/** Spreadsheet-safe cell: quoted, and formulas neutralised (a cell starting with = + - @ would run in Excel). */
const cell = (value: unknown) => {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

/** CSV of the inquiries matching the current list filters (brief §3.10: CSV export for key tables). */
export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session || session === "no-access") return new NextResponse("Not allowed", { status: 403 });

  const sp = request.nextUrl.searchParams;
  const f = parseInquiryFilters({ status: sp.get("status") ?? undefined, q: sp.get("q") ?? undefined });
  const supabase = await createClient();
  const { data, error } = await filteredInquiries(supabase, f, "reference, created_at, status, name, email, company, services, budget, timeline, message, admin_notes")
    .order("created_at", { ascending: false }).limit(5000);
  if (error) return new NextResponse("Export failed", { status: 500 });

  const header = ["Reference", "Received (IST)", "Status", "Name", "Email", "Company", "Services", "Budget", "Timeline", "Message", "Admin notes"];
  const lines = [header.map(cell).join(","), ...((data ?? []) as unknown as Row[]).map((r) =>
    [r.reference, formatDateTime(r.created_at), r.status, r.name, r.email, r.company, r.services.join("; "), r.budget, r.timeline, r.message, r.admin_notes].map(cell).join(","))];

  return new NextResponse("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="brandlix-inquiries-${istDay()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
