/**
 * Supabase connection settings. The URL and publishable key are safe to expose to the browser;
 * the secret key is read only in server-only modules (service.ts).
 * Accepts both the current key names and the legacy anon / service_role names.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when the admin portal can talk to Supabase. */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
