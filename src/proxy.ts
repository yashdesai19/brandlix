import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Only the admin portal. The public website never touches Supabase sessions.
export const config = {
  matcher: ["/admin/:path*"],
};
