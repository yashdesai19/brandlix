import "server-only";
import { isInquiryStatus, type InquiryStatus } from "@/components/admin/status";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export interface InquiryFilters { status: InquiryStatus | "all"; q: string; page: number }

export function parseInquiryFilters(sp: { status?: string; q?: string; page?: string }): InquiryFilters {
  return {
    status: isInquiryStatus(sp.status) ? sp.status : "all",
    // keep only characters that are safe inside a PostgREST or() filter
    q: (sp.q ?? "").replace(/[,()%*\\:"]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80),
    page: Math.max(1, Math.min(1000, Number.parseInt(sp.page ?? "1", 10) || 1)),
  };
}

/** Inquiries query with the list filters applied (no paging, no ordering). */
export function filteredInquiries(supabase: Client, f: Pick<InquiryFilters, "status" | "q">, columns: string, count = false) {
  let query = supabase.from("inquiries").select(columns, count ? { count: "exact" } : undefined);
  if (f.status !== "all") query = query.eq("status", f.status);
  if (f.q) query = query.or(`name.ilike.%${f.q}%,email.ilike.%${f.q}%,company.ilike.%${f.q}%,reference.ilike.%${f.q}%`);
  return query;
}
