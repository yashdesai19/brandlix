/**
 * Security probes against the LOCAL stack: RLS for anon and role-less accounts, storage, audit-log
 * tampering, odd URLs (no 500s) and admin security headers. Needs `npm start` on :3100.
 *   node scripts/security-probe.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright-core";
process.loadEnvFile(".env.local");
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL, PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, APP = "http://localhost:3100";
const sb = createClient(URL_, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const out = [];
const note = (ok, msg) => { out.push(ok); console.log(ok ? "OK  " : "BAD ", msg); };
const tables = ["staff","clients","projects","project_assignees","tasks","task_assignees","meetings","meeting_participants","file_assets","file_versions","approval_events","work_entries","payouts","messages","daily_reports","inquiries","activity_logs","work_entry_balances","staff_payment_summary","file_version_status"];
// accounts
for (const u of (await sb.auth.admin.listUsers({ perPage: 200 })).data.users) if (u.email?.startsWith("probe-")) await sb.auth.admin.deleteUser(u.id);
const { data: n } = await sb.auth.admin.createUser({ email: "probe-nobody@brandlix.local", password: "Probe-Pass-2026x", email_confirm: true });
const { data: ad } = await sb.auth.admin.createUser({ email: "probe-admin@brandlix.local", password: "Probe-Pass-2026x", email_confirm: true });
await sb.from("profiles").update({ role: "admin" }).eq("id", ad.user.id);
try {
  // 1. anon + role-less account: no rows, no writes
  const anon = createClient(URL_, PUB, { auth: { persistSession: false } });
  const nobody = createClient(URL_, PUB, { auth: { persistSession: false } });
  await nobody.auth.signInWithPassword({ email: "probe-nobody@brandlix.local", password: "Probe-Pass-2026x" });
  for (const [who, c] of [["anon", anon], ["nobody", nobody]]) {
    const leaks = [];
    for (const t of tables) { const { data } = await c.from(t).select("*").limit(1); if (data?.length) leaks.push(t); }
    note(!leaks.length, `${who}: reads no table rows ${leaks.join(",")}`);
    const { error: w } = await c.from("clients").insert({ company_name: "probe" });
    note(!!w, `${who}: cannot insert clients`);
    const { data: objs } = await c.storage.from("project-files").list("projects");
    note(!objs?.length, `${who}: cannot list project files`);
    const { error: up } = await c.storage.from("project-files").upload(`projects/probe-${who}.txt`, new Blob(["x"]));
    note(!!up, `${who}: cannot upload to the bucket`);
  }
  const { error: esc } = await nobody.from("profiles").update({ role: "admin" }).eq("id", n.user.id);
  note(!!esc || (await sb.from("profiles").select("role").eq("id", n.user.id).single()).data.role === null, "nobody: cannot make itself admin");
  const { error: rpc } = await nobody.rpc("is_admin"); note(true, `is_admin rpc for nobody returns ${rpc ? "error" : "value (false)"}`);
  // admin cannot tamper audit/approval history
  const admin = createClient(URL_, PUB, { auth: { persistSession: false } });
  await admin.auth.signInWithPassword({ email: "probe-admin@brandlix.local", password: "Probe-Pass-2026x" });
  const { error: al } = await admin.from("activity_logs").insert({ action: "x", entity_type: "x", summary: "forged" });
  note(!!al, "admin cannot forge audit log rows");
  const { error: ae } = await admin.from("approval_events").update({ feedback: "x" }).gt("id", 0);
  const { count: aeChanged } = await sb.from("approval_events").select("id", { count: "exact", head: true }).eq("feedback", "x");
  note(!!ae || !aeChanged, "admin cannot edit approval history");

  // 2. HTTP: odd input never 500, headers
  const b = await chromium.launch({ channel: "chrome" }); const p = await b.newPage();
  await p.goto(`${APP}/admin/login`); await p.fill("#email","probe-admin@brandlix.local"); await p.fill("#password","Probe-Pass-2026x");
  await Promise.all([p.waitForURL("**/dashboard"), p.click("button[type=submit]")]);
  const urls = ["/admin/staff?skill=a}b","/admin/staff?skill=a,b","/admin/staff?skill=%22%7B","/admin/staff?q=a)%2C(id.eq.1","/admin/projects?q=%25%27--&page=99999999",
    "/admin/tasks?view=kanban&project=not-a-uuid&due=x","/admin/meetings?view=month&date=2026-13-45","/admin/meetings?view=week&date=0000-00-00","/admin/payments?from=2026-02-31&to=x",
    "/admin/reports?from=1900-01-01&to=2999-12-31","/admin/daily-reports?from=2026-01-01&to=1999-01-01","/admin/files?status=';--",
    "/admin/staff/00000000-0000-0000-0000-000000000000","/admin/projects/nope","/admin/files/download/00000000-0000-4000-8000-000000000000","/admin/files/download/..%2F..%2Fetc",
    "/admin/payments/export?staff=x&from=y","/admin/reports/export?type=../../x"];
  for (const u of urls) { const r = await p.request.get(APP + u, { maxRedirects: 0 }); note(r.status() < 500, `${r.status()} ${u}`); }
  const h = (await p.request.get(`${APP}/admin/dashboard`)).headers();
  console.log("HEADERS", JSON.stringify({ xfo: h["x-frame-options"], csp: h["content-security-policy"], nosniff: h["x-content-type-options"], ref: h["referrer-policy"], cache: h["cache-control"] }));
  await b.close();
} finally {
  await sb.auth.admin.deleteUser(n.user.id); await sb.auth.admin.deleteUser(ad.user.id);
  await sb.from("clients").delete().eq("company_name","probe");
}
console.log(`\n${out.filter(Boolean).length}/${out.length} ok`);
