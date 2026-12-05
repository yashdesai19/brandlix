import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function signOutAndRedirect(request: NextRequest, query: string) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const res = NextResponse.redirect(new URL(`/admin/login${query}`, request.url), { status: 303 });
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

/** Sign-out button (form POST). */
export async function POST(request: NextRequest) {
  return signOutAndRedirect(request, "?notice=signed-out");
}

/** Used when a signed-in account turns out not to be an admin: end its session and explain why. */
export async function GET(request: NextRequest) {
  const error = request.nextUrl.searchParams.get("error") === "no-access" ? "?error=no-access" : "?notice=signed-out";
  return signOutAndRedirect(request, error);
}
