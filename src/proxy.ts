import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { SUPABASE_URL } from "@/lib/supabase/env";

/**
 * Content-Security-Policy for the admin portal, with a fresh nonce per request: only scripts that
 * Next.js renders (they carry the nonce) can run. Styles allow inline attributes (progress bars and
 * chart widths use them); images and uploads may also come from the Supabase project.
 */
function adminCsp(nonce: string) {
  const isDev = process.env.NODE_ENV === "development";
  const supabase = SUPABASE_URL ? new URL(SUPABASE_URL).origin : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${supabase}`.trim(),
    "font-src 'self'",
    `connect-src 'self' ${supabase}`.trim(),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(supabase.startsWith("https:") ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = adminCsp(nonce);
  // Next.js reads the nonce from the request's CSP header and puts it on its own scripts.
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", csp);
  const response = await updateSession(request);
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

// Only the admin portal. The public website never touches Supabase sessions.
export const config = {
  matcher: ["/admin/:path*"],
};
