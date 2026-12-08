/**
 * Screenshots of every admin page at a laptop viewport, for visual review (LOCAL stack only).
 *   npm start   then   node scripts/ui-review.mjs [width] [height]
 * Uses a throwaway admin (ui-review@brandlix.local), removed at the end. Output: ui-review/.
 */
import { chromium } from "playwright-core";
import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.local");
const APP = "http://localhost:3100";
const W = Number(process.argv[2] ?? 1536), H = Number(process.argv[3] ?? 730);
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
for (const u of (await sb.auth.admin.listUsers({ perPage: 200 })).data.users) if (u.email === "ui-review@brandlix.local") await sb.auth.admin.deleteUser(u.id);
const { data: a } = await sb.auth.admin.createUser({ email: "ui-review@brandlix.local", password: "Ui-Review-2026x", email_confirm: true });
await sb.from("profiles").update({ role: "admin", full_name: "Review Admin" }).eq("id", a.user.id);
const one = async (t) => (await sb.from(t).select("id").limit(1).single()).data?.id;
const [staff, client, project, task, meeting, entry] = await Promise.all(["staff", "clients", "projects", "tasks", "meetings", "work_entries"].map(one));
const asset = await one("file_assets");
const pages = [
  ["01-dashboard", "/admin/dashboard"], ["02-staff", "/admin/staff"], ["03-staff-detail", `/admin/staff/${staff}`], ["04-staff-new", "/admin/staff/new"],
  ["05-clients", "/admin/clients"], ["06-client-detail", `/admin/clients/${client}`], ["07-projects", "/admin/projects"], ["08-project-detail", `/admin/projects/${project}`],
  ["09-project-new", "/admin/projects/new"], ["10-tasks", "/admin/tasks"], ["11-kanban", "/admin/tasks?view=kanban"], ["12-task-detail", `/admin/tasks/${task}`],
  ["13-meetings", "/admin/meetings"], ["14-meetings-week", "/admin/meetings?view=week"], ["15-meetings-month", "/admin/meetings?view=month"], ["16-meeting-detail", `/admin/meetings/${meeting}`],
  ["17-meeting-new", "/admin/meetings/new"], ["18-files", "/admin/files"], ["19-file-new", "/admin/files/new"], ["20-payments", "/admin/payments"],
  ["21-payment-detail", `/admin/payments/${entry}`], ["22-payment-new", "/admin/payments/new"], ["23-messages", "/admin/messages"], ["24-daily", "/admin/daily-reports"],
  ["25-daily-new", "/admin/daily-reports/new"], ["26-reports", "/admin/reports"], ["27-inquiries", "/admin/inquiries"], ["28-settings", "/admin/settings"],
  ...(asset ? [["29-file-detail", `/admin/files/${asset}`]] : []),
];
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage();
  await p.goto(`${APP}/admin/login`); await p.fill("#email", "ui-review@brandlix.local"); await p.fill("#password", "Ui-Review-2026x");
  await Promise.all([p.waitForURL("**/dashboard"), p.click("button[type=submit]")]);
  const only = process.argv[4];
  for (const [name, path] of pages) {
    if (only && !name.includes(only)) continue;
    await p.goto(APP + path); await p.waitForLoadState("networkidle");
    await p.screenshot({ path: `ui-review/${name}-${W}.png`, caret: "initial" });
    await p.screenshot({ path: `ui-review/${name}-${W}-full.png`, fullPage: true, caret: "initial" });
  }
  // signed out, so the login page itself is shown (signed in, it redirects to the dashboard)
  const out = await (await b.newContext({ viewport: { width: W, height: H } })).newPage();
  await out.goto(`${APP}/admin/login`);
  await out.screenshot({ path: `ui-review/00-login-${W}.png` });
} finally { await b.close(); await sb.auth.admin.deleteUser(a.user.id); }
console.log("done", W, H);
