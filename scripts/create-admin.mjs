/**
 * Creates (or promotes) an admin account. Public sign-up is switched off, so this is how admins are made.
 *
 *   npm run admin:create -- --email owner@studio.com --name "Owner Name" [--password "…"]
 *   npm run admin:create -- --email someone@studio.com --revoke     (removes admin access)
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) from the
 * environment or .env.local. Without --password a strong one is generated and printed once.
 */
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const email = arg("email")?.trim().toLowerCase();
const name = arg("name")?.trim() ?? "";
let password = arg("password");
const revoke = args.includes("--revoke");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error("Usage: npm run admin:create -- --email you@example.com --name \"Your Name\" [--password …] [--revoke]"); process.exit(1); }
if (!url || !key) { console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY (set them in .env.local or the environment)."); process.exit(1); }

const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUserId(address) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === address);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

let userId = await findUserId(email);

if (revoke) {
  if (!userId) { console.error(`No account for ${email}.`); process.exit(1); }
  const { error } = await sb.from("profiles").update({ role: null }).eq("id", userId);
  if (error) { console.error(error.message); process.exit(1); }
  console.log(`Admin access removed from ${email}.`);
  process.exit(0);
}

let generated = false;
if (!password && !userId) {
  // 18 random bytes, plus guaranteed upper, lower and digit to satisfy the password rule
  password = `${randomBytes(18).toString("base64url")}Aa7`;
  generated = true;
}

if (userId) {
  if (password) {
    const { error } = await sb.auth.admin.updateUserById(userId, { password });
    if (error) { console.error(`Couldn't set the password: ${error.message}`); process.exit(1); }
  }
} else {
  const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (error) { console.error(`Couldn't create the account: ${error.message}`); process.exit(1); }
  userId = data.user.id;
}

const update = { role: "admin", active: true, ...(name ? { full_name: name } : {}) };
const { error } = await sb.from("profiles").update(update).eq("id", userId);
if (error) { console.error(`Account exists but the admin role couldn't be set: ${error.message}`); process.exit(1); }

console.log(`Admin ready: ${email}`);
if (generated) console.log(`Temporary password (shown once, change it in Settings after signing in): ${password}`);
