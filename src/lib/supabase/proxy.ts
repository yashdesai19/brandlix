import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isSupabaseConfigured } from "./env";

/** Admin pages that work without a session. */
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/forgot-password", "/admin/auth/"];

const isPublicPath = (path: string) => PUBLIC_ADMIN_PATHS.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p));

/**
 * Runs before every /admin request: refreshes the Supabase session cookie and sends signed-out
 * visitors to the login page. This is a convenience redirect, not the security boundary:
 * pages and Server Actions check the admin role again, and row-level security protects the data.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured) return response; // the login page explains how to configure

  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  // Validates the JWT (and refreshes it if needed). Keep this call right after creating the client.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    const [p, q] = path.split("?");
    url.pathname = p;
    url.search = q ? `?${q}` : "";
    const res = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) res.cookies.set(cookie);
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  };

  // A Server Action call (form submit) is not redirected here: a redirect response would leave the
  // form hanging. The action's own requireAdmin() answers with a redirect React understands.
  const isServerAction = request.method === "POST" && request.headers.has("next-action");
  if (!signedIn && !isPublicPath(pathname) && !isServerAction) {
    const back = pathname === "/admin" || pathname === "/admin/dashboard" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    return redirectTo(`/admin/login${back}`);
  }
  if (signedIn && (pathname === "/admin/login" || pathname === "/admin")) {
    return redirectTo("/admin/dashboard");
  }
  return response;
}
