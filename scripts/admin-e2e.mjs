/**
 * End-to-end test of Phase 2 against the LOCAL Supabase stack (never run against production):
 * route protection, sign-in, roles, dashboard numbers, Contact brief → inquiry, inquiry follow-up,
 * CSV export, password reset through the local mail inbox, settings, mobile menu.
 *
 *   npm run db:start && npm run db:reset && npm run build && npm start
 *   npm run e2e:admin
 *
 * Creates two throwaway accounts (e2e-admin@brandlix.local, e2e-nobody@brandlix.local) and removes
 * them, and the inquiries it sends, at the end. Screenshots: e2e-report/.
 */
import { chromium } from "playwright-core";
import { createClient } from "@supabase/supabase-js";
import { existsSync, mkdirSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const APP = (process.env.APP_URL ?? "http://localhost:3100").replace(/\/$/, "");
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
if (!/127\.0\.0\.1|localhost/.test(SUPA ?? "")) { console.error("Refusing to run: NEXT_PUBLIC_SUPABASE_URL is not the local stack."); process.exit(1); }

const sb = createClient(SUPA, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const ADMIN = { email: "e2e-admin@brandlix.local", password: "E2eAdmin-Pass-2026" };
const NOBODY = { email: "e2e-nobody@brandlix.local", password: "E2eNobody-Pass-2026" };
const NEW_PASSWORD = "E2eAdmin-Reset-2026";
const OUT = "e2e-report";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };

// ---------- setup: accounts ----------
async function cleanupUsers() {
  const { data } = await sb.auth.admin.listUsers({ perPage: 200 });
  for (const u of data?.users ?? []) if (u.email?.startsWith("e2e-")) await sb.auth.admin.deleteUser(u.id);
}
await cleanupUsers();
const { data: a, error: ea } = await sb.auth.admin.createUser({ email: ADMIN.email, password: ADMIN.password, email_confirm: true, user_metadata: { full_name: "Eva Admin" } });
if (ea) throw ea;
await sb.from("profiles").update({ role: "admin", full_name: "Eva Admin" }).eq("id", a.user.id);
const { error: en } = await sb.auth.admin.createUser({ email: NOBODY.email, password: NOBODY.password, email_confirm: true });
if (en) throw en;
await fetch(`${MAILPIT}/api/v1/messages`, { method: "DELETE" }).catch(() => {});

const browser = await chromium.launch({ channel: "chrome", headless: true });
const consoleErrors = [];
async function newPage(viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => consoleErrors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  return { ctx, page };
}
const login = async (page, who) => {
  await page.goto(`${APP}/admin/login`);
  await page.fill("#email", who.email);
  await page.fill("#password", who.password);
  await Promise.all([page.waitForURL((u) => !u.pathname.endsWith("/admin/login") || u.search.includes("error"), { timeout: 15000 }).catch(() => {}), page.click("button[type=submit]")]);
};

try {
  // ---------- route protection ----------
  {
    const { ctx, page } = await newPage();
    await page.goto(`${APP}/admin/dashboard`);
    check("signed out: /admin/dashboard goes to the login page", new URL(page.url()).pathname === "/admin/login");
    await page.goto(`${APP}/admin/inquiries?status=new`);
    check("signed out: deep link keeps a safe ?next=", page.url().includes("next=%2Fadmin%2Finquiries"));
    const csv = await page.request.get(`${APP}/admin/inquiries/export`, { maxRedirects: 0 });
    check("signed out: CSV export is not served", csv.status() !== 200, `status ${csv.status()}`);
    await page.screenshot({ path: `${OUT}/login-1440.png` });
    await page.fill("#email", ADMIN.email);
    await page.fill("#password", "wrong-password-1A");
    await page.click("button[type=submit]");
    await page.waitForSelector("form [role=alert]");
    check("wrong password: generic error, still on login", (await page.textContent("form [role=alert]")).includes("incorrect") && page.url().includes("/admin/login"));
    await page.goto(`${APP}/admin/login?next=https://evil.example`);
    await page.fill("#email", ADMIN.email);
    await page.fill("#password", ADMIN.password);
    await Promise.all([page.waitForURL("**/admin/dashboard", { timeout: 15000 }), page.click("button[type=submit]")]);
    check("an outside ?next= is ignored (no open redirect)", new URL(page.url()).pathname === "/admin/dashboard");
    await ctx.close();
  }

  // ---------- account without the admin role ----------
  {
    const { ctx, page } = await newPage();
    await login(page, NOBODY);
    await page.waitForURL("**/admin/login?error=no-access", { timeout: 15000 }).catch(() => {});
    check("an account without the admin role is signed out with an explanation", page.url().includes("error=no-access") && (await page.textContent("body")).includes("doesn't have admin access"));
    await page.goto(`${APP}/admin/dashboard`);
    check("…and stays out", new URL(page.url()).pathname === "/admin/login");
    await ctx.close();
  }

  // ---------- dashboard numbers match the records ----------
  const { ctx, page } = await newPage();
  await login(page, ADMIN);
  check("admin signs in and lands on the dashboard", new URL(page.url()).pathname === "/admin/dashboard");
  await page.waitForSelector("h1");
  const stat = async (label) => page.evaluate((l) => [...document.querySelectorAll("p")].find((p) => p.textContent === l)?.nextElementSibling?.textContent, label);
  const [{ count: staffN }, { count: projN }, { count: taskN }, { data: owedRows }, { count: newInq }] = await Promise.all([
    sb.from("staff").select("id", { count: "exact", head: true }).eq("status", "active"),
    sb.from("projects").select("id", { count: "exact", head: true }).in("status", ["new", "in_progress", "review", "approved"]),
    sb.from("tasks").select("id", { count: "exact", head: true }).neq("status", "completed"),
    sb.from("work_entry_balances").select("balance_paise").neq("payment_status", "paid"),
    sb.from("inquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  const owed = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(owedRows.reduce((s, r) => s + r.balance_paise, 0) / 100);
  check("dashboard: Total staff matches the database", (await stat("Total staff")) === String(staffN), `${await stat("Total staff")} vs ${staffN}`);
  check("dashboard: Active projects matches", (await stat("Active projects")) === String(projN));
  check("dashboard: Pending tasks matches", (await stat("Pending tasks")) === String(taskN));
  check("dashboard: Pending freelancer payments matches", (await stat("Pending freelancer payments")) === owed, `${await stat("Pending freelancer payments")} vs ${owed}`);
  check("dashboard: New inquiries matches", (await stat("New inquiries")) === String(newInq));
  check("dashboard: recent activity feed shows logged actions", (await page.locator("ol li").count()) > 0);
  await page.screenshot({ path: `${OUT}/dashboard-1440.png`, fullPage: true });

  // ---------- Contact brief → stored inquiry ----------
  const site = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const sp = await site.newPage();
  sp.on("pageerror", (e) => consoleErrors.push(e.message));
  await sp.goto(`${APP}/contact`);
  await sp.waitForTimeout(3200); // real people take a few seconds; faster briefs are treated as bots
  await sp.click("text=Packaging design"); await sp.click("#nextb");
  await sp.click("text=₹50,000 – ₹1,50,000"); await sp.click("#nextb");
  await sp.click("text=Within 1–2 months"); await sp.click("#nextb");
  await sp.fill("input[name=name]", "E2E Visitor"); await sp.fill("input[name=email]", "e2e-visitor@example.com");
  await sp.fill("textarea[name=msg]", "Testing the online brief."); await sp.click("#nextb");
  check("contact (online): review shows 'Send brief' and an email fallback", (await sp.textContent("#send")).includes("Send brief") && (await sp.isVisible("text=Send it from your email app")));
  await sp.click("#send");
  await sp.waitForSelector(".sent.on", { timeout: 15000 });
  const ref = await sp.textContent(".sent.on dd");
  check("contact: brief is sent and a reference is shown", /^BX-[0-9A-F]{8}$/.test(ref ?? ""), ref);
  await sp.screenshot({ path: `${OUT}/contact-sent-1440.png` });
  const { data: stored } = await sb.from("inquiries").select("id, name, services, budget, timeline, message, ip_hash, status").eq("reference", ref).maybeSingle();
  check("contact: the brief is stored with its answers (IP only as a hash)", stored?.name === "E2E Visitor" && stored.services[0] === "Packaging design" && stored.budget === "₹50,000 – ₹1,50,000" && /^[0-9a-f]{64}$/.test(stored.ip_hash ?? ""));

  // honeypot: looks like success to the bot, nothing stored
  const before = (await sb.from("inquiries").select("id", { count: "exact", head: true })).count;
  await sp.goto(`${APP}/contact`);
  await sp.waitForTimeout(3200);
  await sp.click("text=Logo design"); await sp.click("#nextb");
  await sp.click("text=Under ₹50,000"); await sp.click("#nextb");
  await sp.click("text=Flexible"); await sp.click("#nextb");
  await sp.fill("input[name=name]", "Bot"); await sp.fill("input[name=email]", "bot@example.com");
  await sp.evaluate(() => { const el = document.querySelector("input[name=website]"); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, "http://spam.example"); el.dispatchEvent(new Event("input", { bubbles: true })); });
  await sp.click("#nextb"); await sp.click("#send");
  await sp.waitForSelector(".sent.on", { timeout: 15000 });
  const after = (await sb.from("inquiries").select("id", { count: "exact", head: true })).count;
  check("contact: honeypot-filled brief gets a normal answer but is not stored", after === before, `${before} → ${after}`);
  await site.close();

  // ---------- inquiry follow-up ----------
  await page.goto(`${APP}/admin/inquiries?q=E2E`);
  check("inquiries: search finds the new brief", (await page.locator("tbody tr").count()) === 1);
  await page.screenshot({ path: `${OUT}/inquiries-1440.png` });
  await page.click("tbody tr a");
  await page.waitForSelector("#status");
  await page.selectOption("#status", "contacted");
  await page.fill("#admin_notes", "Called, sending a quote.");
  await page.click("text=Save changes");
  await page.waitForSelector("text=Saved.");
  const { data: upd } = await sb.from("inquiries").select("status, admin_notes").eq("reference", ref).single();
  check("inquiry: status and notes are saved", upd.status === "contacted" && upd.admin_notes === "Called, sending a quote.");
  await page.reload();
  check("inquiry: history shows the status change with who did it", (await page.textContent("body")).includes("Inquiry E2E Visitor → Contacted") && (await page.textContent("body")).includes("Eva Admin"));
  await page.screenshot({ path: `${OUT}/inquiry-detail-1440.png`, fullPage: true });

  const csv = await page.request.get(`${APP}/admin/inquiries/export?q=E2E`);
  const body = await csv.text();
  check("CSV export: downloads with a header and the row", csv.headers()["content-type"].startsWith("text/csv") && body.includes("Reference") && body.includes(ref));

  // ---------- settings ----------
  await page.goto(`${APP}/admin/settings`);
  await page.fill("#full_name", "Eva Admin Updated");
  await page.click("text=Save name");
  await page.waitForSelector("text=Name saved.");
  check("settings: name is saved", (await sb.from("profiles").select("full_name").eq("id", a.user.id).single()).data.full_name === "Eva Admin Updated");
  await page.fill("#current", "not-my-password-1A"); await page.fill("#password", NEW_PASSWORD); await page.fill("#confirm", NEW_PASSWORD);
  await page.click("text=Change password");
  await page.waitForSelector("text=current password is incorrect");
  check("settings: a wrong current password is refused", true);
  await ctx.close();

  // ---------- forgot password via the local inbox ----------
  {
    const { ctx: c2, page: p2 } = await newPage();
    await p2.goto(`${APP}/admin/forgot-password`);
    await p2.fill("#email", ADMIN.email);
    await p2.click("button[type=submit]");
    await p2.waitForSelector("text=reset link is on its way");
    let link = null;
    for (let i = 0; i < 20 && !link; i++) {
      await sleep(500);
      const list = await (await fetch(`${MAILPIT}/api/v1/messages`)).json();
      const msg = list.messages?.find((m) => m.To?.some((t) => t.Address === ADMIN.email));
      if (msg) {
        const full = await (await fetch(`${MAILPIT}/api/v1/message/${msg.ID}`)).json();
        link = (full.HTML ?? full.Text).match(/href="([^"]+admin\/auth\/confirm[^"]+)"/)?.[1]?.replace(/&amp;/g, "&");
      }
    }
    check("forgot password: reset email arrives with a link to /admin/auth/confirm", !!link);
    await p2.goto(link);
    await p2.waitForURL("**/admin/reset-password", { timeout: 15000 });
    await p2.fill("#password", "short"); await p2.fill("#confirm", "short"); await p2.click("button[type=submit]");
    await p2.waitForSelector("form [role=alert]");
    check("reset: a weak password is refused", (await p2.textContent("form [role=alert]")).includes("At least 10"));
    await p2.fill("#password", NEW_PASSWORD); await p2.fill("#confirm", NEW_PASSWORD); await p2.click("button[type=submit]");
    await p2.waitForURL("**/admin/dashboard?notice=password-updated", { timeout: 15000 });
    check("reset: new password saved, admin is in", (await p2.textContent("body")).includes("Your password has been updated"));
    await p2.goto(link);
    check("reset link works only once", p2.url().includes("error=link") || new URL(p2.url()).pathname !== "/admin/reset-password");
    await c2.close();
    const { ctx: c3, page: p3 } = await newPage();
    await login(p3, { email: ADMIN.email, password: NEW_PASSWORD });
    check("sign in works with the new password", new URL(p3.url()).pathname === "/admin/dashboard");
    // sign out
    await p3.click("text=Sign out");
    await p3.waitForURL("**/admin/login?notice=signed-out");
    await p3.goto(`${APP}/admin/dashboard`);
    check("sign out ends the session", new URL(p3.url()).pathname === "/admin/login");
    await c3.close();
  }

  // ---------- mobile ----------
  {
    const { ctx: c4, page: p4 } = await newPage({ width: 390, height: 844 });
    await login(p4, { email: ADMIN.email, password: NEW_PASSWORD });
    const overflow = await p4.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check("mobile dashboard: no horizontal overflow", overflow <= 0, `${overflow}px`);
    await p4.screenshot({ path: `${OUT}/dashboard-390.png`, fullPage: true });
    await p4.click("button[aria-controls=admin-drawer]");
    await p4.waitForSelector("#admin-drawer");
    await p4.screenshot({ path: `${OUT}/menu-390.png` });
    await p4.click("#admin-drawer >> text=Inquiries");
    await p4.waitForURL("**/admin/inquiries");
    check("mobile menu opens and navigates", !(await p4.isVisible("#admin-drawer")));
    await c4.close();
  }

  check("no console or page errors in the admin or on Contact", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
  await sb.from("inquiries").delete().in("email", ["e2e-visitor@example.com", "bot@example.com"]);
  await cleanupUsers();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed. Screenshots: ${OUT}/`);
process.exitCode = failed ? 1 : 0;
