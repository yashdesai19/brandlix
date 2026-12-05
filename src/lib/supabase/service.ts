import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { SUPABASE_URL } from "./env";

const secretKey = () => process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

/** True when the server can write website inquiries (needs the secret key). */
export const hasServiceCredentials = () => Boolean(SUPABASE_URL && secretKey());

/**
 * Privileged client that BYPASSES row-level security. Server-only, used for exactly one job in
 * version 1: storing briefs sent from the public Contact page after they have been validated.
 * Never import this from client components or use it for admin screens (those use server.ts).
 */
export function createServiceClient() {
  const key = secretKey();
  if (!SUPABASE_URL || !key) throw new Error("Supabase service credentials are not configured.");
  return createClient<Database>(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
