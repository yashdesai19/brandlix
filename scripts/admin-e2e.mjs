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
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";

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
    await page.screenshot({ path: `${OUT}/login-1440.png`, caret: "initial" });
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
  await page.screenshot({ path: `${OUT}/dashboard-1440.png`, fullPage: true, caret: "initial" });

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
  await sp.screenshot({ path: `${OUT}/contact-sent-1440.png`, caret: "initial" });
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
  await page.screenshot({ path: `${OUT}/inquiries-1440.png`, caret: "initial" });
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
  await page.screenshot({ path: `${OUT}/inquiry-detail-1440.png`, fullPage: true, caret: "initial" });

  const csv = await page.request.get(`${APP}/admin/inquiries/export?q=E2E`);
  const body = await csv.text();
  check("CSV export: downloads with a header and the row", csv.headers()["content-type"].startsWith("text/csv") && body.includes("Reference") && body.includes(ref));

  // =====================================================================
  // Phase 3: staff & freelancers, clients, projects, tasks
  // =====================================================================
  const fieldError = (id) => page.evaluate((i) => document.getElementById(i)?.closest(".grid")?.querySelector("p.text-danger")?.textContent ?? "", id);
  const waitFieldError = (id, text) => page.waitForFunction(([i, t]) => (document.getElementById(i)?.closest(".grid")?.querySelector("p.text-danger")?.textContent ?? "").includes(t), [id, text], { timeout: 10000 }).then(() => true, () => false);
  const idFromUrl = () => new URL(page.url()).pathname.split("/")[3];

  // ---------- staff & freelancers ----------
  await page.goto(`${APP}/admin/staff`);
  check("staff: sidebar links to the module", await page.isVisible("nav[aria-label=Admin] a[href='/admin/staff']"));
  check("staff: list shows the people in the database", (await page.locator("tbody tr").count()) === (await sb.from("staff").select("id", { count: "exact", head: true })).count);
  await page.goto(`${APP}/admin/staff?skill=Packaging`);
  const pkg = await page.locator("tbody tr").allTextContents();
  check("staff: skill filter", pkg.length >= 1 && pkg.every((t) => t.includes("Packaging")), `${pkg.length} rows`);
  await page.goto(`${APP}/admin/staff?skill=Packaging}`);
  check("staff: an unknown or malformed skill is ignored, not used as a filter", (await page.locator("tbody tr").count()) === (await sb.from("staff").select("id", { count: "exact", head: true })).count);
  {
    const h = (await page.request.get(`${APP}/admin/staff`)).headers();
    check("security: admin pages can't be framed and aren't MIME-sniffed",
      h["x-frame-options"] === "DENY" && (h["content-security-policy"] ?? "").includes("frame-ancestors 'none'") && h["x-content-type-options"] === "nosniff" && h["referrer-policy"] === "strict-origin-when-cross-origin");
  }
  {
    const r1 = await page.request.get(`${APP}/admin/staff`);
    const html = await r1.text();
    const csp1 = r1.headers()["content-security-policy"] ?? "";
    const nonce = csp1.match(/'nonce-([^']+)'/)?.[1];
    const r2 = await page.request.get(`${APP}/admin/staff`);
    const scripts = [...html.matchAll(/<script[\s>][^>]*>?/g)].map((m) => m[0]);
    check("security: CSP allows only this response's scripts (nonce + strict-dynamic, no unsafe-inline scripts)",
      !!nonce && csp1.includes("'strict-dynamic'") && !/script-src[^;]*'unsafe-inline'/.test(csp1) && scripts.length > 0 && scripts.every((t) => t.includes(`nonce="${nonce}"`)), `${scripts.length} scripts, ${html.length} bytes, status ${r1.status()}`);
    check("security: a new nonce on every request", nonce !== (r2.headers()["content-security-policy"] ?? "").match(/'nonce-([^']+)'/)?.[1]);
  }
  await page.goto(`${APP}/admin/staff?work_type=full_time&status=active`);
  check("staff: work type + status filters", (await page.locator("tbody tr").allTextContents()).every((t) => t.includes("Full-time") && t.includes("Active")));

  await page.goto(`${APP}/admin/staff/new`);
  await page.click("text=Add person");
  await page.waitForSelector("form [role=alert]");
  check("staff: an empty form is refused with a field message", (await fieldError("full_name")).includes("Full name is required"));
  await page.fill("#full_name", "E2E Designer");
  await page.fill("#email", "e2e-designer@example.com");
  await page.fill("#skills", "Logo design, E2E skill");
  await page.selectOption("#work_type", "freelance");
  await page.fill("#agreed_rate_paise", "1,500");
  await page.click("text=Add person");
  check("staff: a rate without a rate type is refused, typed values are kept", (await waitFieldError("rate_type", "per")) && (await page.inputValue("#full_name")) === "E2E Designer");
  await page.selectOption("#rate_type", "per_design");
  const { PNG } = await import("pngjs");
  const png = new PNG({ width: 600, height: 400 }); png.data.fill(200);
  await page.setInputFiles("#avatar", { name: "face.png", mimeType: "image/png", buffer: PNG.sync.write(png) });
  await page.waitForFunction(() => document.querySelector("#avatar")?.files?.[0]?.type === "image/webp", null, { timeout: 5000 }).catch(() => {});
  await Promise.all([page.waitForURL(/\/admin\/staff\/[0-9a-f-]{36}\?notice=saved/, { timeout: 15000 }), page.click("text=Add person")]);
  const staffId = idFromUrl();
  const { data: newStaff } = await sb.from("staff").select("*").eq("id", staffId).single();
  check("staff: created with rate in paise and skills as a list", newStaff.agreed_rate_paise === 150000 && newStaff.rate_type === "per_design" && newStaff.skills.join("|") === "Logo design|E2E skill");
  check("staff: profile image is resized in the browser and stored privately", /^staff\/.+\.webp$/.test(newStaff.avatar_path ?? "") && (await page.locator("main img[src*='token=']").count()) > 0, newStaff.avatar_path);
  await page.screenshot({ path: `${OUT}/staff-detail-1440.png`, fullPage: true, caret: "initial" });

  await page.click("main >> text=Edit");
  await page.waitForSelector("#phone");
  await page.fill("#phone", "+91 98765 43210");
  await Promise.all([page.waitForURL("**?notice=saved"), page.click("text=Save changes")]);
  check("staff: edit saves", (await sb.from("staff").select("phone").eq("id", staffId).single()).data.phone === "+91 98765 43210");
  await page.click("text=Deactivate");
  await page.waitForSelector("text=Reactivate");
  check("staff: deactivate", (await sb.from("staff").select("status").eq("id", staffId).single()).data.status === "inactive");
  await page.goto(`${APP}/admin/staff?status=inactive&q=E2E`);
  check("staff: inactive filter finds them", (await page.locator("tbody tr").count()) === 1);
  await page.goto(`${APP}/admin/staff/${staffId}`);
  await page.click("text=Reactivate");
  await page.waitForSelector("text=Deactivate");
  await page.goto(`${APP}/admin/staff`);
  await page.screenshot({ path: `${OUT}/staff-1440.png`, fullPage: true, caret: "initial" });

  // ---------- clients ----------
  await page.goto(`${APP}/admin/clients/new`);
  await page.fill("#company_name", "E2E Tea Co");
  await page.fill("#email", "not-an-email");
  await page.click("text=Add client");
  check("clients: an invalid email is refused", await waitFieldError("email", "valid email"));
  await page.fill("#email", "Hello@E2E-Tea.example");
  await page.fill("#contact_person", "Ira Bose");
  await Promise.all([page.waitForURL(/\/admin\/clients\/[0-9a-f-]{36}\?notice=saved/, { timeout: 15000 }), page.click("text=Add client")]);
  const clientId = idFromUrl();
  check("clients: created (email stored in lower case)", (await sb.from("clients").select("email").eq("id", clientId).single()).data.email === "hello@e2e-tea.example");
  await page.goto(`${APP}/admin/clients?q=Ira`);
  check("clients: search by contact person", (await page.locator("tbody tr").count()) === 1 && (await page.textContent("tbody")).includes("E2E Tea Co"));
  await page.goto(`${APP}/admin/clients/${clientId}/edit`);
  await page.fill("#address", "12 Tea Street, Pune");
  await Promise.all([page.waitForURL("**?notice=saved"), page.click("text=Save changes")]);
  check("clients: edit saves and the detail page shows it", (await page.textContent("main")).includes("12 Tea Street, Pune"));
  const { count: anonClients } = await createClient(SUPA, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } }).from("clients").select("id", { count: "exact", head: true });
  check("clients: not readable with the public (anon) key", !anonClients);

  // ---------- projects ----------
  await page.goto(`${APP}/admin/clients/${clientId}`);
  await page.click("main >> text=New project");
  await page.waitForSelector("#name");
  check("projects: 'New project' from a client preselects that client", (await page.inputValue("#client_id")) === clientId);
  await page.fill("#name", "E2E Tea packaging");
  await page.selectOption("#category", "packaging");
  await page.fill("#start_date", "2026-12-10");
  await page.fill("#deadline", "2026-12-01");
  await page.fill("#reference_links", "not a link");
  await page.click("text=Create project");
  check("projects: deadline before start and a bad reference link are refused", (await waitFieldError("deadline", "before the start")) && (await fieldError("reference_links")).includes("web link"));
  await page.fill("#deadline", "2026-12-31");
  await page.fill("#reference_links", "https://example.com/moodboard\nhttps://example.com/brief");
  await page.fill("#budget_paise", "1,20,000");
  await page.check(`input[name=assignees][value='${staffId}']`);
  await Promise.all([page.waitForURL(/\/admin\/projects\/[0-9a-f-]{36}\?notice=saved/, { timeout: 15000 }), page.click("text=Create project")]);
  const projectId = idFromUrl();
  const { data: proj } = await sb.from("projects").select("code, budget_paise, reference_links, project_assignees(staff_id)").eq("id", projectId).single();
  check("projects: created with a Project ID, budget in paise, references and team", /^BLX-\d{2}-\d{4}$/.test(proj.code) && proj.budget_paise === 12000000 && proj.reference_links.length === 2 && proj.project_assignees[0]?.staff_id === staffId, proj.code);
  check("projects: detail page shows the ID, team and assignment history", (await page.textContent("main")).includes(proj.code) && (await page.textContent("main")).includes("E2E Designer assigned to"));
  await page.selectOption("#quick-status", "in_progress");
  await page.click("text=Update status");
  await page.waitForFunction(() => document.body.textContent.includes("→ In progress"), null, { timeout: 10000 }).catch(() => {});
  check("projects: quick status change is saved and logged", (await sb.from("projects").select("status").eq("id", projectId).single()).data.status === "in_progress");
  await page.goto(`${APP}/admin/projects?q=${proj.code}`);
  check("projects: search by Project ID", (await page.locator("tbody tr").count()) === 1);
  await page.goto(`${APP}/admin/projects?category=packaging&client=${clientId}`);
  check("projects: category + client filters", (await page.locator("tbody tr").count()) === 1);
  await page.goto(`${APP}/admin/clients/${clientId}`);
  check("clients: detail lists the client's projects, delete is blocked", (await page.textContent("main")).includes("E2E Tea packaging") && !(await page.isVisible("text=Delete client")));

  // ---------- tasks ----------
  await page.goto(`${APP}/admin/projects/${projectId}`);
  await page.click("main >> text=Add task");
  await page.waitForSelector("#title");
  check("tasks: new task from a project preselects it and suggests its team", (await page.inputValue("#project_id")) === projectId && (await page.isChecked(`input[name=assignees][value='${staffId}']`)));
  await page.fill("#title", "E2E Box dieline");
  await page.fill("#due_date", "2026-01-15"); // in the past → overdue
  await page.selectOption("#priority", "urgent");
  await page.selectOption("#status", "revision_required");
  await page.click("text=Create task");
  check("tasks: Revision Required without feedback is refused", await waitFieldError("feedback", "revision"));
  await page.selectOption("#status", "todo");
  await Promise.all([page.waitForURL(/\/admin\/tasks\/[0-9a-f-]{36}\?notice=saved/, { timeout: 15000 }), page.click("text=Create task")]);
  const taskA = idFromUrl();
  check("tasks: created with its assignee, shown as overdue", (await sb.from("task_assignees").select("staff_id").eq("task_id", taskA)).data?.[0]?.staff_id === staffId && (await page.isVisible("main >> text=Overdue")));
  await page.goto(`${APP}/admin/tasks/new?project=${projectId}`);
  await page.fill("#title", "E2E Label artwork");
  await Promise.all([page.waitForURL(/\/admin\/tasks\/[0-9a-f-]{36}\?notice=saved/, { timeout: 15000 }), page.click("text=Create task")]);
  const taskB = idFromUrl();

  await page.goto(`${APP}/admin/tasks?project=${projectId}`);
  check("tasks list: project filter", (await page.locator("tbody tr").count()) === 2);
  await page.goto(`${APP}/admin/tasks?project=${projectId}&due=overdue`);
  check("tasks list: overdue filter, marked in red", (await page.locator("tbody tr").count()) === 1 && (await page.textContent("tbody")).includes("E2E Box dieline"));
  await page.goto(`${APP}/admin/tasks?assignee=${staffId}&priority=urgent`);
  check("tasks list: assignee + priority filters", (await page.locator("tbody tr").allTextContents()).some((t) => t.includes("E2E Box dieline")) && !(await page.textContent("tbody")).includes("E2E Label artwork"));
  await page.screenshot({ path: `${OUT}/tasks-list-1440.png`, fullPage: true, caret: "initial" });

  // Kanban: drag A from To Do to In Progress
  await page.goto(`${APP}/admin/tasks?view=kanban&project=${projectId}`);
  await page.waitForSelector(`[data-card='${taskA}']`);
  check("kanban: five status columns", (await page.locator("[data-column]").count()) === 5);
  await page.dragAndDrop(`[data-card='${taskA}']`, "[data-column=in_progress]");
  let moved = null;
  for (let i = 0; i < 20 && moved !== "in_progress"; i++) { await sleep(250); moved = (await sb.from("tasks").select("status").eq("id", taskA).single()).data.status; }
  check("kanban: drag and drop changes the status", moved === "in_progress");
  check("kanban: the move is logged as a status change", ((await sb.from("activity_logs").select("summary").eq("entity_id", taskA).eq("action", "task.status_changed")).data ?? []).some((r) => r.summary.includes("→ In progress")));
  // keyboard / no-drag fallback: B to Submitted via the card's menu
  await page.selectOption(`[data-card='${taskB}'] select`, "submitted");
  moved = null;
  for (let i = 0; i < 20 && moved !== "submitted"; i++) { await sleep(250); moved = (await sb.from("tasks").select("status").eq("id", taskB).single()).data.status; }
  check("kanban: 'Move to' menu works without dragging", moved === "submitted");
  // reorder inside a column: B above A in In Progress
  await page.selectOption(`[data-card='${taskB}'] select`, "in_progress");
  for (let i = 0; i < 20 && (await sb.from("tasks").select("status").eq("id", taskB).single()).data.status !== "in_progress"; i++) await sleep(250);
  await page.reload();
  await page.waitForSelector(`[data-column=in_progress] [data-card='${taskB}']`);
  await page.dragAndDrop(`[data-card='${taskB}']`, `[data-card='${taskA}']`, { targetPosition: { x: 20, y: 4 } });
  let order = [];
  for (let i = 0; i < 20; i++) {
    await sleep(250);
    const { data } = await sb.from("tasks").select("id, position").in("id", [taskA, taskB]);
    order = data.sort((x, y) => x.position - y.position).map((r) => r.id);
    if (order[0] === taskB) break;
  }
  check("kanban: cards can be reordered inside a column", order[0] === taskB);
  check("kanban: reordering is not logged as an edit", !((await sb.from("activity_logs").select("id").eq("entity_id", taskA).eq("action", "task.updated")).data ?? []).length);
  await page.reload();
  await page.waitForSelector(`[data-card='${taskA}']`);
  check("kanban: board order survives a reload", await page.evaluate(([a, b]) => { const col = document.querySelector("[data-column=in_progress]"); const ids = [...col.querySelectorAll("[data-card]")].map((e) => e.dataset.card); return ids.indexOf(b) < ids.indexOf(a); }, [taskA, taskB]));
  await page.screenshot({ path: `${OUT}/tasks-kanban-1440.png`, fullPage: true, caret: "initial" });

  // revision round: feedback saved, counted
  await page.goto(`${APP}/admin/tasks/${taskA}`);
  await page.selectOption("#status", "revision_required");
  await page.fill("#feedback", "Make the logo larger.");
  await Promise.all([page.waitForURL("**?notice=saved"), page.click("text=Save changes")]);
  const { data: tA } = await sb.from("tasks").select("revision_count, feedback").eq("id", taskA).single();
  check("tasks: revision request saves feedback and counts the round", tA.revision_count === 1 && tA.feedback === "Make the logo larger.");
  await page.goto(`${APP}/admin/dashboard`);
  check("dashboard: overdue task surfaces under upcoming deadlines", (await page.textContent("main")).includes("E2E Box dieline"));
  await page.goto(`${APP}/admin/staff/${staffId}`);
  check("staff: profile shows assigned project and tasks", (await page.textContent("main")).includes("E2E Tea packaging") && (await page.textContent("main")).includes("E2E Box dieline"));

  // ---------- meetings & calendar ----------
  const istDayOf = (offset) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + offset * 86400000));
  const meetDay = istDayOf(1);
  check("meetings: sidebar links to the module", await page.isVisible("nav[aria-label=Admin] a[href='/admin/meetings']"));
  await page.goto(`${APP}/admin/projects/${projectId}`);
  await page.click("main >> a:has-text('Schedule')");
  await page.waitForSelector("#title");
  check("meetings: scheduling from a project preselects it, its team and its client",
    (await page.inputValue("#project_id")) === projectId && (await page.isChecked(`input[name=staff_ids][value='${staffId}']`)) && (await page.isChecked(`input[name=client_ids][value='${clientId}']`)));
  await page.fill("#title", "E2E Kickoff call");
  await page.fill("#date", meetDay);
  await page.fill("#start_time", "15:00");
  await page.fill("#end_time", "14:00");
  await page.fill("#guests", "Guest One <guest1@example.com>\nnot-an-email");
  await page.click("text=Schedule meeting");
  check("meetings: end before start is refused", await waitFieldError("end_time", "end after"));
  check("meetings: a guest without an email is refused", (await fieldError("guests")).includes("needs an email"));
  await page.fill("#end_time", "15:45");
  await page.fill("#guests", "Guest One <Guest1@Example.com>");
  await page.fill("#meeting_url", "https://meet.google.com/e2e-test-call");
  await page.fill("#agenda", "Brief walkthrough");
  await Promise.all([page.waitForURL(/\/admin\/meetings\/[0-9a-f-]{36}\?notice=saved/, { timeout: 15000 }), page.click("text=Schedule meeting")]);
  const meetingId = idFromUrl();
  const { data: mt } = await sb.from("meetings").select("starts_at, ends_at, project_id, meeting_participants(staff_id, client_id, guest_email)").eq("id", meetingId).single();
  check("meetings: times are stored as IST (15:00 IST = 09:30 UTC)", new Date(mt.starts_at).toISOString() === `${meetDay}T09:30:00.000Z` && new Date(mt.ends_at).toISOString() === `${meetDay}T10:15:00.000Z`, mt.starts_at);
  check("meetings: team, client and guest participants are saved",
    mt.meeting_participants.length === 3 && mt.meeting_participants.some((p) => p.guest_email === "guest1@example.com") && mt.meeting_participants.some((p) => p.client_id === clientId));
  check("meetings: detail shows IST times, join link and participants",
    (await page.textContent("main")).includes("3:00 pm – 3:45 pm") && (await page.isVisible("main a[href='https://meet.google.com/e2e-test-call']")) && (await page.textContent("main")).includes("Guest One"));
  await page.fill("#notes", "Client liked option B.");
  await page.fill("#follow_ups", "Send revised logo by Friday.");
  await page.click("text=Save notes");
  await page.waitForSelector("text=Notes saved.");
  const { data: mn } = await sb.from("meetings").select("notes, follow_ups").eq("id", meetingId).single();
  check("meetings: notes and follow-up actions are saved", mn.notes === "Client liked option B." && mn.follow_ups === "Send revised logo by Friday.");
  await page.screenshot({ path: `${OUT}/meeting-detail-1440.png`, fullPage: true, caret: "initial" });

  await page.goto(`${APP}/admin/meetings/${meetingId}/edit`);
  await page.fill("#end_time", "16:00");
  await Promise.all([page.waitForURL("**?notice=saved"), page.click("text=Save changes")]);
  check("meetings: edit saves and keeps participants",
    new Date((await sb.from("meetings").select("ends_at").eq("id", meetingId).single()).data.ends_at).toISOString() === `${meetDay}T10:30:00.000Z`
    && (await sb.from("meeting_participants").select("id", { count: "exact", head: true }).eq("meeting_id", meetingId)).count === 3);

  await page.goto(`${APP}/admin/meetings`);
  check("meetings: agenda view lists upcoming meetings", (await page.textContent("main")).includes("E2E Kickoff call"));
  await page.goto(`${APP}/admin/meetings?view=week&date=${meetDay}`);
  check("meetings: week view puts it on its day", ((await page.textContent(`[data-day='${meetDay}']`)) ?? "").includes("E2E Kickoff call"));
  await page.screenshot({ path: `${OUT}/meetings-week-1440.png`, fullPage: true, caret: "initial" });
  await page.goto(`${APP}/admin/meetings?view=month&date=${meetDay}`);
  check("meetings: month view puts it on its day", ((await page.textContent(`[data-day='${meetDay}']`)) ?? "").includes("E2E Kickoff call"));
  check("meetings: month view shows whole weeks", (await page.locator("[data-day]").count()) % 7 === 0);
  await page.screenshot({ path: `${OUT}/meetings-month-1440.png`, fullPage: true, caret: "initial" });
  await page.goto(`${APP}/admin/meetings?project=${projectId}`);
  check("meetings: project filter", (await page.locator("main li").count()) === 1);
  await page.goto(`${APP}/admin/projects/${projectId}`);
  check("projects: detail lists the project's meetings", (await page.textContent("main")).includes("E2E Kickoff call"));
  await page.goto(`${APP}/admin/dashboard`);
  check("dashboard: shows this week's upcoming meetings", (await page.textContent("main")).includes("E2E Kickoff call"));

  // a second meeting, deleted from its page
  await page.goto(`${APP}/admin/meetings/new?date=${meetDay}`);
  await page.fill("#title", "E2E Throwaway");
  await Promise.all([page.waitForURL(/\/admin\/meetings\/[0-9a-f-]{36}\?notice=saved/, { timeout: 15000 }), page.click("text=Schedule meeting")]);
  const throwaway = idFromUrl();
  await page.check("form:has(button:has-text('Delete meeting')) input[name=confirm]");
  await Promise.all([page.waitForURL("**/admin/meetings?notice=deleted"), page.click("main button:has-text('Delete meeting')")]);
  check("meetings: delete", !(await sb.from("meetings").select("id").eq("id", throwaway).maybeSingle()).data);

  // ---------- files & approvals ----------
  // own client/project/task: a project with reviewed files can't be deleted (cleaned up at the end)
  const { data: fClient } = await sb.from("clients").insert({ company_name: "E2E Files Client" }).select("id").single();
  const { data: fProject } = await sb.from("projects").insert({ client_id: fClient.id, name: "E2E Files project" }).select("id, code").single();
  const { data: fTask } = await sb.from("tasks").insert({ project_id: fProject.id, title: "E2E Files task" }).select("id").single();
  check("files: sidebar links to the module", await page.isVisible("nav[aria-label=Admin] a[href='/admin/files']"));

  await page.goto(`${APP}/admin/files/new?task=${fTask.id}`);
  await page.waitForSelector("#file");
  check("files: upload from a task presets its project and task", (await page.inputValue("#project_id")) === fProject.id && (await page.inputValue("#task_id")) === fTask.id);
  await page.setInputFiles("#file", { name: "setup.exe", mimeType: "application/octet-stream", buffer: Buffer.from("MZ") });
  check("files: a file type outside the brief's list is refused", ((await page.textContent("main")) ?? "").includes("Use AI, PSD, CDR, PDF, PNG, JPG or ZIP"));
  const hugePath = `${OUT}/huge-test.zip`; // Playwright won't take a buffer this size
  writeFileSync(hugePath, Buffer.alloc(50 * 1024 * 1024 + 1));
  await page.setInputFiles("#file", hugePath);
  rmSync(hugePath, { force: true });
  check("files: a file over 50 MB is refused before uploading", ((await page.textContent("main")) ?? "").includes("the limit is 50 MB"));
  const logoPng = new PNG({ width: 300, height: 200 }); logoPng.data.fill(120);
  const logoBuf = PNG.sync.write(logoPng);
  await page.setInputFiles("#file", { name: "Logo Concept A.png", mimeType: "image/png", buffer: logoBuf });
  await page.fill("#title", "E2E Logo");
  await Promise.all([page.waitForURL(/\/admin\/files\/[0-9a-f-]{36}\?notice=uploaded/, { timeout: 30000 }), page.click("main button[type=submit]:has-text('Upload')")]);
  const assetId = idFromUrl();
  const { data: v1 } = await sb.from("file_versions").select("id, version, storage_path, size_bytes, original_name, mime_type").eq("asset_id", assetId).single();
  check("files: v1 recorded with original name, real size and type, under the project's folder",
    v1.version === 1 && v1.original_name === "Logo Concept A.png" && v1.size_bytes === logoBuf.length && v1.mime_type === "image/png" && v1.storage_path.startsWith(`projects/${fProject.id}/${assetId}/`), v1.storage_path);
  check("files: image preview through a signed URL", (await page.locator("main img[src*='token=']").count()) === 1);
  check("files: a new upload starts as Pending Review", ((await page.textContent("main")) ?? "").includes("Pending Review"));

  const dl = await page.request.get(`${APP}/admin/files/download/${v1.id}`);
  check("files: download serves the private file under its original name", dl.ok() && (await dl.body()).length === logoBuf.length && (dl.headers()["content-disposition"] ?? "").includes("Logo Concept A.png"), dl.headers()["content-disposition"]);
  {
    const anonCtx = await browser.newContext();
    const r = await anonCtx.request.get(`${APP}/admin/files/download/${v1.id}`, { maxRedirects: 0 });
    check("files: signed out, the download route doesn't serve the file", r.status() !== 200 && !(r.headers()["location"] ?? "").includes("token="), `status ${r.status()}`);
    const pub = await anonCtx.request.get(`${SUPA}/storage/v1/object/public/project-files/${v1.storage_path}`);
    check("files: the bucket has no public URL", !pub.ok(), `status ${pub.status()}`);
    await anonCtx.close();
  }

  // review: revision needs feedback; it can update the linked task
  await page.check("input[name=status][value=revision_required]");
  await page.click("main button:has-text('Request revision')");
  check("files: a revision request without feedback is refused", await waitFieldError("feedback", "Say what needs to change"));
  await page.check("input[name=status][value=revision_required]");
  await page.fill("#feedback", "Make the wordmark bolder.");
  await page.click("main button:has-text('Request revision')");
  await page.waitForSelector("text=Revision requested.");
  const { data: ev1 } = await sb.from("approval_events").select("status, feedback, reviewer_id").eq("file_version_id", v1.id);
  const { data: fTaskNow } = await sb.from("tasks").select("status, feedback").eq("id", fTask.id).single();
  check("files: revision request is stored with feedback and reviewer", ev1.length === 1 && ev1[0].status === "revision_required" && ev1[0].feedback === "Make the wordmark bolder." && ev1[0].reviewer_id === a.user.id);
  check("files: …and the linked task becomes Revision Required with the feedback", fTaskNow.status === "revision_required" && fTaskNow.feedback === "Make the wordmark bolder.");

  // v2 as a PDF, then approve it
  const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
  await page.goto(`${APP}/admin/files/${assetId}`);
  await page.setInputFiles("#file", { name: "logo-v2.pdf", mimeType: "application/pdf", buffer: pdf });
  await Promise.all([page.waitForURL(`**/admin/files/${assetId}?notice=uploaded`, { timeout: 30000 }), page.click("main button:has-text('Upload new version')")]);
  const { data: vs } = await sb.from("file_version_status").select("id, version, approval_status").eq("asset_id", assetId).order("version");
  check("files: a new version is numbered v2 and pending review", vs.length === 2 && vs[1].version === 2 && vs[1].approval_status === "pending_review" && vs[0].approval_status === "revision_required");
  check("files: PDF versions get a preview link", await page.isVisible("main a:has-text('Open PDF preview')"));
  await page.check("input[name=status][value=approved]");
  await page.fill("#feedback", "Looks great.");
  await page.click("main button:has-text('Approve')");
  await page.waitForSelector("text=Approved.");
  check("files: approval stored for the latest version", (await sb.from("file_version_status").select("approval_status").eq("id", vs[1].id).single()).data.approval_status === "approved");
  await page.reload();
  const historyText = await page.locator("main li").allTextContents();
  check("files: review history lists both decisions with reviewer and time", historyText.filter((t) => /by Eva Admin/.test(t)).length === 2);
  check("files: a reviewed file can't be deleted", await page.isVisible("text=Reviewed files are kept"));
  const fileLog = ((await sb.from("activity_logs").select("summary").in("entity_id", [v1.id, vs[1].id])).data ?? []).map((r) => r.summary);
  check("files: upload and approval are in the audit trail", fileLog.includes("File uploaded: Logo Concept A.png (v1)") && fileLog.includes("Design approved: logo-v2.pdf v2"), fileLog.join(" | "));
  await page.screenshot({ path: `${OUT}/file-detail-1440.png`, fullPage: true, caret: "initial" });

  await page.goto(`${APP}/admin/files?status=approved&project=${fProject.id}`);
  check("files: list filters by approval status and project", (await page.locator("tbody tr").count()) === 1 && ((await page.textContent("tbody")) ?? "").includes("E2E Logo"));
  await page.goto(`${APP}/admin/projects/${fProject.id}`);
  check("projects: detail links the file with its approval status", await page.isVisible(`main a[href='/admin/files/${assetId}']`) && ((await page.textContent("main")) ?? "").includes("Approved"));

  // a mistaken upload can be deleted, storage included
  await page.goto(`${APP}/admin/files/new?project=${fProject.id}`);
  await page.setInputFiles("#file", { name: "oops.zip", mimeType: "application/zip", buffer: Buffer.from("PK\u0005\u0006" + "\0".repeat(18), "binary") });
  await Promise.all([page.waitForURL(/\/admin\/files\/[0-9a-f-]{36}\?notice=uploaded/, { timeout: 30000 }), page.click("main button[type=submit]:has-text('Upload')")]);
  const oopsId = idFromUrl();
  const { data: oopsV } = await sb.from("file_versions").select("storage_path").eq("asset_id", oopsId).single();
  check("files: title defaults to the file name", ((await page.textContent("h1")) ?? "").includes("oops"));
  await page.check("form:has(button:has-text('Delete file')) input[name=confirm]");
  await Promise.all([page.waitForURL(`**/admin/projects/${fProject.id}?notice=file-deleted`), page.click("main button:has-text('Delete file')")]);
  const { data: gone } = await sb.storage.from("project-files").list(`projects/${fProject.id}/${oopsId}`);
  check("files: deleting an unreviewed file removes the record and the stored object", !(await sb.from("file_assets").select("id").eq("id", oopsId).maybeSingle()).data && !(gone ?? []).length, oopsV.storage_path);

  // ---------- freelancer payments ----------
  const totalOf = (label) => page.textContent(`[data-total='${label}']`);
  check("payments: sidebar links to the module", await page.isVisible("nav[aria-label=Admin] a[href='/admin/payments']"));
  await page.goto(`${APP}/admin/payments/new?staff=${staffId}`);
  await page.waitForSelector("#description");
  check("payments: the person's agreed rate and rate type are filled in", (await page.inputValue("#rate_paise")) === "1500" && (await page.inputValue("#rate_type")) === "per_design");
  await page.fill("#description", "E2E Social posts");
  await page.selectOption("#project_id", fProject.id);
  await page.fill("#quantity", "0");
  await page.click("main button:has-text('Add work entry')");
  check("payments: a zero quantity is refused", await waitFieldError("quantity", "above 0"));
  await page.fill("#quantity", "12");
  check("payments: gross amount is previewed as rate × quantity", (await page.textContent("[data-gross]")) === "₹18,000");
  await Promise.all([page.waitForURL(/\/admin\/payments\/[0-9a-f-]{36}\?notice=saved/, { timeout: 15000 }), page.click("main button:has-text('Add work entry')")]);
  const entryId = idFromUrl();
  check("payments: work entry stored, gross computed by the database (paise)", (await sb.from("work_entries").select("gross_paise").eq("id", entryId).single()).data.gross_paise === 1800000);

  await page.fill("#amount_paise", "5,000");
  await page.selectOption("#method", "upi");
  await page.fill("#reference", "UTR-E2E-1");
  await page.fill("#notes", "Advance");
  await page.click("text=Record payment");
  await page.waitForSelector("text=Payment recorded.");
  const bal1 = (await sb.from("work_entry_balances").select("paid_paise, balance_paise, payment_status").eq("id", entryId).single()).data;
  check("payments: an advance makes it Partially Paid with the right balance", bal1.paid_paise === 500000 && bal1.balance_paise === 1300000 && bal1.payment_status === "partially_paid");
  await page.reload();
  check("payments: remaining balance shown on the entry", (await totalOf("Remaining balance")) === "₹13,000");
  await page.fill("#amount_paise", "20000");
  await page.click("text=Record payment");
  check("payments: paying more than the balance is refused", await waitFieldError("amount_paise", "more than the remaining balance (₹13,000)"));
  await page.fill("#amount_paise", "13000");
  await page.fill("#reference", "UTR-E2E-2");
  await page.click("text=Record payment");
  await page.waitForSelector("text=Fully paid"); // the form gives way once nothing is owed
  await page.reload();
  check("payments: the final payment makes it Paid", (await sb.from("work_entry_balances").select("payment_status").eq("id", entryId).single()).data.payment_status === "paid" && await page.isVisible("text=Fully paid"));
  check("payments: payments are in the audit trail with ₹ amounts",
    ((await sb.from("activity_logs").select("summary").eq("action", "payment.recorded")).data ?? []).some((r) => r.summary === "Payment recorded: ₹5,000 to E2E Designer"));
  check("payments: work with payments can't be deleted", await page.isVisible("text=Remove them first to delete it"));
  await page.screenshot({ path: `${OUT}/payment-entry-1440.png`, fullPage: true, caret: "initial" });

  await page.goto(`${APP}/admin/payments?staff=${staffId}`);
  check("payments: person ledger totals", (await totalOf("Agreed work value")) === "₹18,000" && (await totalOf("Paid")) === "₹18,000" && (await totalOf("Balance owed")) === "₹0");
  await page.goto(`${APP}/admin/payments?staff=${staffId}&status=paid&project=${fProject.id}`);
  check("payments: freelancer + status + project filters", (await page.locator("tbody tr").count()) === 1);
  await page.goto(`${APP}/admin/payments?staff=${staffId}&from=${istDayOf(1)}`);
  check("payments: date filter", (await page.locator("tbody tr").count()) === 0);
  await page.goto(`${APP}/admin/payments`);
  await page.screenshot({ path: `${OUT}/payments-1440.png`, fullPage: true, caret: "initial" });
  const pcsv = await page.request.get(`${APP}/admin/payments/export?staff=${staffId}`);
  const pcsvBody = await pcsv.text();
  check("payments: CSV export with the filters", pcsv.headers()["content-type"].startsWith("text/csv") && pcsvBody.includes("E2E Social posts") && pcsvBody.includes('"18000.00"') && pcsvBody.includes('"Paid"'));

  // remove a payment recorded by mistake; editing can't go below what's been paid
  await page.goto(`${APP}/admin/payments/${entryId}`);
  const payRow = page.locator("main li").first();
  await payRow.locator("summary:has-text('Remove')").click();
  await payRow.locator("input[name=confirm]").check();
  await Promise.all([page.waitForURL("**?notice=payment-deleted"), payRow.locator("button:has-text('Remove payment')").click()]);
  const bal2 = (await sb.from("work_entry_balances").select("paid_paise, payment_status").eq("id", entryId).single()).data;
  check("payments: removing a payment updates the balance and status", bal2.paid_paise === 1300000 && bal2.payment_status === "partially_paid");
  await page.goto(`${APP}/admin/payments/${entryId}/edit`);
  await page.fill("#quantity", "5");
  await page.click("text=Save changes");
  check("payments: the value can't be lowered below what's already paid", await waitFieldError("quantity", "already been paid"));
  // an entry without payments can be deleted
  await page.goto(`${APP}/admin/payments/new?staff=${staffId}`);
  await page.fill("#description", "E2E Mistake");
  await Promise.all([page.waitForURL(/\/admin\/payments\/[0-9a-f-]{36}\?notice=saved/, { timeout: 15000 }), page.click("main button:has-text('Add work entry')")]);
  const mistakeId = idFromUrl();
  await page.check("form:has(button:has-text('Delete work entry')) input[name=confirm]");
  await Promise.all([page.waitForURL("**/admin/payments?notice=deleted"), page.click("main button:has-text('Delete work entry')")]);
  check("payments: a work entry without payments can be deleted", !(await sb.from("work_entries").select("id").eq("id", mistakeId).maybeSingle()).data);
  await page.goto(`${APP}/admin/staff/${staffId}`);
  check("staff: profile links to the ledger and shows the work", await page.isVisible(`main a[href='/admin/payments?staff=${staffId}']`) && ((await page.textContent("main")) ?? "").includes("E2E Social posts"));

  // ---------- team communication ----------
  check("messages: sidebar links to the module", await page.isVisible("nav[aria-label=Admin] a[href='/admin/messages']"));
  await page.goto(`${APP}/admin/messages`);
  await page.click("main button:has-text('Post')");
  check("messages: an empty message is refused", await page.waitForSelector("text=Write something first.", { timeout: 10000 }).then(() => true, () => false));
  await page.selectOption("#kind", "announcement");
  await page.fill("#body", "E2E: studio closed on Friday");
  await page.check("input[name=pinned]");
  await page.click("main button:has-text('Post')");
  await page.waitForSelector("text=Posted.");
  const { data: ann } = await sb.from("messages").select("id, kind, pinned, author_id, project_id").eq("body", "E2E: studio closed on Friday").single();
  check("messages: a pinned announcement is stored with its author", ann.kind === "announcement" && ann.pinned && ann.author_id === a.user.id && ann.project_id === null);
  await page.selectOption("#kind", "note");
  await page.selectOption("#message_project", projectId);
  await page.fill("#body", "E2E note: client prefers warm colours");
  await page.click("main button:has-text('Post')");
  // "Posted." is still on screen from the first post: wait for the row instead
  for (let i = 0; i < 40 && !(await sb.from("messages").select("id").eq("body", "E2E note: client prefers warm colours").maybeSingle()).data; i++) await sleep(250);
  check("messages: a note can be tied to a project", (await sb.from("messages").select("project_id").eq("body", "E2E note: client prefers warm colours").single()).data.project_id === projectId);
  await page.goto(`${APP}/admin/dashboard`);
  check("dashboard: pinned announcements are shown", ((await page.textContent("[data-announcement]")) ?? "").includes("studio closed on Friday"));

  await page.goto(`${APP}/admin/tasks/${taskA}`);
  await page.fill("#body", "E2E comment: logo needs more contrast");
  await page.click("main button:has-text('Add comment')");
  await page.waitForSelector("text=Posted.");
  const { data: cm } = await sb.from("messages").select("kind, task_id, project_id").eq("body", "E2E comment: logo needs more contrast").single();
  check("messages: a task comment carries its task and project", cm.kind === "comment" && cm.task_id === taskA && cm.project_id === projectId);
  check("messages: the comment shows on the task with author and time", ((await page.textContent("main")) ?? "").includes("logo needs more contrast") && ((await page.textContent("main")) ?? "").includes("Eva Admin"));
  await page.goto(`${APP}/admin/projects/${projectId}`);
  const projText = (await page.textContent("main")) ?? "";
  check("projects: notes & comments card shows project notes and task comments", projText.includes("client prefers warm colours") && projText.includes("logo needs more contrast"));
  await page.fill("#body", "E2E note from the project page");
  await page.click("main button:has-text('Post')");
  await page.waitForSelector("text=Posted.");
  check("messages: posting from a project page ties the note to it", (await sb.from("messages").select("project_id, kind").eq("body", "E2E note from the project page").single()).data.project_id === projectId);

  await page.goto(`${APP}/admin/messages?kind=comment&q=contrast`);
  check("messages: type + search filters", (await page.locator("main section:has(h2:text-is('History')) li[data-message]").count()) === 1);
  await page.screenshot({ path: `${OUT}/messages-1440.png`, fullPage: true, caret: "initial" });
  await page.goto(`${APP}/admin/messages?kind=announcement&q=studio`);
  await page.locator(`li[data-message='${ann.id}']`).first().locator("button:has-text('Unpin')").click();
  await page.waitForFunction((id) => !document.querySelector(`li[data-message='${id}'] button`)?.textContent?.includes("Unpin"), ann.id, { timeout: 10000 }).catch(() => {});
  check("messages: unpin", !(await sb.from("messages").select("pinned").eq("id", ann.id).single()).data.pinned);
  const annLi = page.locator(`li[data-message='${ann.id}']`).first();
  await annLi.locator("summary:has-text('Delete')").click();
  await annLi.locator("input[name=confirm]").check();
  await annLi.locator("button:has-text('Delete message')").click();
  for (let i = 0; i < 20 && (await sb.from("messages").select("id").eq("id", ann.id).maybeSingle()).data; i++) await sleep(250);
  check("messages: delete", !(await sb.from("messages").select("id").eq("id", ann.id).maybeSingle()).data);

  // ---------- daily work reports ----------
  const today0 = istDayOf(0), yesterday = istDayOf(-1);
  check("daily reports: sidebar links to the module", await page.isVisible("nav[aria-label=Admin] a[href='/admin/daily-reports']"));
  await page.goto(`${APP}/admin/daily-reports/new?staff=${staffId}`);
  await page.waitForSelector("#completed_work");
  await page.fill("#hours", "25");
  await page.click("main button:has-text('Save report')");
  check("daily reports: completed work is required", await waitFieldError("completed_work", "required"));
  check("daily reports: hours above 24 are refused", (await fieldError("hours")).includes("between 0 and 24"));
  await page.fill("#hours", "6.5");
  await page.selectOption("#project_id", projectId);
  await page.fill("#completed_work", "E2E: built the logo grid");
  await page.fill("#pending_work", "E2E: colour variants");
  await Promise.all([page.waitForURL(`**/admin/daily-reports?from=${today0}&to=${today0}&notice=saved`, { timeout: 15000 }), page.click("main button:has-text('Save report')")]);
  const { data: dr1 } = await sb.from("daily_reports").select("id, hours, project_id, report_date").eq("completed_work", "E2E: built the logo grid").single();
  check("daily reports: saved with date, project and hours", dr1.report_date === today0 && Number(dr1.hours) === 6.5 && dr1.project_id === projectId);
  await page.goto(`${APP}/admin/daily-reports/new?staff=${staffId}`);
  await page.fill("#report_date", yesterday);
  await page.fill("#hours", "3");
  await page.fill("#completed_work", "E2E: client call prep");
  await Promise.all([page.waitForURL(/\/admin\/daily-reports\?.*notice=saved/, { timeout: 15000 }), page.click("main button:has-text('Save report')")]);
  const { data: dr2 } = await sb.from("daily_reports").select("id").eq("completed_work", "E2E: client call prep").single();

  await page.goto(`${APP}/admin/daily-reports?staff=${staffId}`);
  check("daily reports: daily view groups by day (last 7 days)", (await page.locator("[data-day]").count()) === 2 && await page.isVisible(`[data-day='${today0}'] >> text=E2E: colour variants`));
  check("daily reports: per-person total hours", ((await page.textContent(`[data-person-summary='${staffId}']`)) ?? "").includes("9.5 h"));
  await page.screenshot({ path: `${OUT}/daily-reports-1440.png`, fullPage: true, caret: "initial" });
  await page.goto(`${APP}/admin/daily-reports?staff=${staffId}&from=${today0}&to=${today0}`);
  check("daily reports: date range filter", (await page.locator("[data-day]").count()) === 1);
  await page.goto(`${APP}/admin/daily-reports?project=${projectId}&from=${yesterday}&to=${today0}`);
  check("daily reports: project filter", ((await page.textContent("main")) ?? "").includes("logo grid") && !((await page.textContent("main")) ?? "").includes("client call prep"));
  await page.goto(`${APP}/admin/daily-reports?view=weekly&staff=${staffId}`);
  const weeklyHours = await page.$$eval(`tr[data-person='${staffId}']`, (rows) => rows.reduce((s, r) => s + parseFloat(r.children[3].textContent), 0));
  check("daily reports: weekly summary adds up the hours", weeklyHours === 9.5, String(weeklyHours));
  await page.screenshot({ path: `${OUT}/daily-reports-weekly-1440.png`, fullPage: true, caret: "initial" });

  await page.goto(`${APP}/admin/daily-reports/${dr1.id}`);
  await page.fill("#hours", "7");
  await Promise.all([page.waitForURL(/notice=saved/, { timeout: 15000 }), page.click("main button:has-text('Save changes')")]);
  check("daily reports: edit saves", Number((await sb.from("daily_reports").select("hours").eq("id", dr1.id).single()).data.hours) === 7);
  await page.goto(`${APP}/admin/daily-reports/${dr2.id}`);
  await page.check("form:has(button:has-text('Delete report')) input[name=confirm]");
  await Promise.all([page.waitForURL("**/admin/daily-reports?notice=deleted"), page.click("main button:has-text('Delete report')")]);
  check("daily reports: delete", !(await sb.from("daily_reports").select("id").eq("id", dr2.id).maybeSingle()).data);

  // ---------- performance reports ----------
  const statOf = async (id) => ((await page.textContent(`[data-stat='${id}'] p:nth-child(2)`)) ?? "").trim();
  check("reports: sidebar links to the module", await page.isVisible("nav[aria-label=Admin] a[href='/admin/reports']"));
  await page.goto(`${APP}/admin/reports`);
  const [{ count: newN }, { count: overdueN }, { count: holdN }, { data: balRows }, { data: staffBal }] = await Promise.all([
    sb.from("projects").select("id", { count: "exact", head: true }).eq("status", "new"),
    sb.from("projects").select("id", { count: "exact", head: true }).lt("deadline", today0).neq("status", "completed"),
    sb.from("projects").select("id", { count: "exact", head: true }).eq("status", "on_hold"),
    sb.from("work_entry_balances").select("balance_paise"),
    sb.from("staff_payment_summary").select("balance_paise").eq("staff_id", staffId).single(),
  ]);
  const inr = (p) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(p / 100);
  check("reports: New / On hold / Overdue project counts match the records",
    (await statOf("projects-new")) === String(newN) && (await statOf("projects-on-hold")) === String(holdN) && (await statOf("projects-overdue")) === String(overdueN),
    `${await statOf("projects-new")}/${newN} ${await statOf("projects-overdue")}/${overdueN}`);
  check("reports: pending freelancer balance matches the ledger", (await statOf("cost-balance")) === inr(balRows.reduce((s, r) => s + r.balance_paise, 0)));
  check("reports: per-person balance matches the person's ledger", ((await page.textContent(`tr[data-person='${staffId}'] [data-col=balance]`)) ?? "") === inr(staffBal.balance_paise));
  check("reports: monthly trend chart with legend and table view", (await page.locator("svg[role=img] [data-category]").count()) >= 1 && await page.isVisible("text=Show as table"));
  // a project completed today (started 10 days ago) shows in the completion time and the period
  const { data: doneP } = await sb.from("projects").insert({ client_id: fClient.id, name: "E2E Done project", start_date: istDayOf(-10), status: "completed" }).select("id").single();
  await page.reload();
  const avg = await statOf("avg-completion");
  check("reports: average completion time is computed from completed projects", /^\d+(\.\d)? days$/.test(avg), avg);
  await page.screenshot({ path: `${OUT}/reports-1440.png`, fullPage: true, caret: "initial" });
  check("reports: Print / Save as PDF button", await page.isVisible("main button:has-text('Save as PDF')"));
  await page.emulateMedia({ media: "print" });
  check("reports: print layout hides the sidebar, period filters and buttons",
    !(await page.isVisible("aside")) && !(await page.isVisible("form[aria-label='Report period']")) && !(await page.isVisible("main button:has-text('Save as PDF')")) && await page.isVisible("[data-stat='projects-new']"));
  await page.pdf({ path: `${OUT}/reports.pdf`, format: "A4", printBackground: true });
  await page.emulateMedia({ media: "screen" });
  await page.goto(`${APP}/admin/reports?from=${istDayOf(-1)}&to=${today0}`);
  check("reports: custom date range", ((await page.textContent("main header, main h1 + p, main p")) ?? "").length > 0 && (await page.inputValue("input[name=from]")) === istDayOf(-1));
  await page.goto(`${APP}/admin/reports?preset=this-year`);
  check("reports: 'This year' preset", (await page.inputValue("input[name=from]")) === `${today0.slice(0, 4)}-01-01`);
  const rp = await page.request.get(`${APP}/admin/reports/export?type=projects&preset=this-year`);
  const rpBody = await rp.text();
  check("reports: projects CSV export", rp.headers()["content-type"].startsWith("text/csv") && rpBody.includes(fProject.code) && rpBody.includes("Days to complete"));
  const rc = await (await page.request.get(`${APP}/admin/reports/export?type=costs&preset=this-year`)).text();
  check("reports: costs CSV export ends with totals", rc.trim().split("\r\n").at(-1).startsWith('"Total"'));
  const rs = await (await page.request.get(`${APP}/admin/reports/export?type=staff`)).text();
  check("reports: workload CSV export lists people", rs.includes("E2E Designer"));
  await sb.from("projects").delete().eq("id", doneP.id);

  // delete task, then project, then client
  await page.goto(`${APP}/admin/tasks/${taskB}`);
  await page.check("form:has(button:has-text('Delete task')) input[name=confirm]");
  await Promise.all([page.waitForURL("**?notice=task-deleted"), page.click("main button:has-text('Delete task')")]);
  check("tasks: delete", !(await sb.from("tasks").select("id").eq("id", taskB).maybeSingle()).data);
  await page.check("form:has(button:has-text('Delete project')) input[name=confirm]");
  await Promise.all([page.waitForURL("**/admin/projects?notice=deleted"), page.click("main button:has-text('Delete project')")]);
  check("projects: delete removes the project and its tasks", !(await sb.from("tasks").select("id").eq("id", taskA).maybeSingle()).data);
  await page.goto(`${APP}/admin/clients/${clientId}`);
  await page.check("form:has(button:has-text('Delete client')) input[name=confirm]");
  await Promise.all([page.waitForURL("**/admin/clients?notice=deleted"), page.click("main button:has-text('Delete client')")]);
  check("clients: a client without projects can be deleted", !(await sb.from("clients").select("id").eq("id", clientId).maybeSingle()).data);

  // mobile: lists and board don't break the page
  {
    const { ctx: cm, page: pm } = await newPage({ width: 390, height: 844 });
    await login(pm, ADMIN);
    for (const path of ["/admin/staff", "/admin/clients", "/admin/projects", "/admin/tasks", "/admin/tasks?view=kanban", "/admin/meetings", "/admin/meetings?view=week", "/admin/meetings?view=month", "/admin/files", "/admin/payments", "/admin/messages", "/admin/daily-reports", "/admin/daily-reports?view=weekly", "/admin/reports"]) {
      await pm.goto(`${APP}${path}`);
      const ov = await pm.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(`mobile ${path}: no page-level horizontal overflow`, ov <= 0, `${ov}px`);
    }
    await pm.goto(`${APP}/admin/meetings?view=month`);
    const days = await pm.evaluate(() => [...document.querySelectorAll("[data-day]")].slice(0, 7).map((d) => d.getBoundingClientRect().right - innerWidth));
    check("mobile month view: all seven days fit on screen", days.length === 7 && days.every((r) => r <= 1), days.map(Math.round).join(","));
    const seedProject = (await sb.from("projects").select("id").like("name", "%(demo)").limit(1).single()).data?.id;
    if (seedProject) {
      await pm.goto(`${APP}/admin/projects/${seedProject}`);
      const widths = await pm.evaluate(() => [...document.querySelectorAll("main a[href^='/admin/tasks/'] p.truncate:first-child")].map((p) => Math.round(p.getBoundingClientRect().width)));
      check("mobile project page: task names keep room next to their badges", widths.length > 0 && widths.every((w) => w >= 150), widths.join(","));
    }
    await pm.screenshot({ path: `${OUT}/tasks-kanban-390.png`, caret: "initial" });
    await cm.close();
  }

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
    await p4.screenshot({ path: `${OUT}/dashboard-390.png`, fullPage: true, caret: "initial" });
    await p4.click("button[aria-controls=admin-drawer]");
    await p4.waitForSelector("#admin-drawer");
    await p4.screenshot({ path: `${OUT}/menu-390.png`, caret: "initial" });
    await p4.click("#admin-drawer >> text=Inquiries");
    await p4.waitForURL("**/admin/inquiries");
    check("mobile menu opens and navigates", !(await p4.isVisible("#admin-drawer")));
    await c4.close();
  }

  check("no console or page errors in the admin or on Contact", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
  await sb.from("inquiries").delete().in("email", ["e2e-visitor@example.com", "bot@example.com"]);
  await sb.from("meetings").delete().like("title", "E2E%");
  await sb.from("messages").delete().like("body", "E2E%");
  // uploaded project files (storage objects first, then the rows go with their projects)
  const { data: e2eProjects } = await sb.from("projects").select("id").like("name", "E2E%");
  for (const p of e2eProjects ?? []) {
    const { data: folders } = await sb.storage.from("project-files").list(`projects/${p.id}`);
    for (const f of folders ?? []) {
      const { data: objs } = await sb.storage.from("project-files").list(`projects/${p.id}/${f.name}`);
      if (objs?.length) await sb.storage.from("project-files").remove(objs.map((o) => `projects/${p.id}/${f.name}/${o.name}`));
    }
  }
  // Phase 3 records (projects first: they reference clients and staff)
  const { data: e2eStaff } = await sb.from("staff").select("id, avatar_path").like("full_name", "E2E%");
  // payments reference staff (restrict): payouts, then work entries
  if (e2eStaff?.length) {
    const { data: we } = await sb.from("work_entries").select("id").in("staff_id", e2eStaff.map((s) => s.id));
    if (we?.length) {
      await sb.from("payouts").delete().in("work_entry_id", we.map((w) => w.id));
      await sb.from("work_entries").delete().in("id", we.map((w) => w.id));
    }
  }
  const { data: e2eClients } = await sb.from("clients").select("id").like("company_name", "E2E%");
  if (e2eClients?.length) await sb.from("projects").delete().in("client_id", e2eClients.map((c) => c.id));
  await sb.from("projects").delete().like("name", "E2E%");
  if (e2eClients?.length) await sb.from("clients").delete().in("id", e2eClients.map((c) => c.id));
  for (const s of e2eStaff ?? []) {
    const { data: files } = await sb.storage.from("project-files").list(`staff/${s.id}`);
    if (files?.length) await sb.storage.from("project-files").remove(files.map((f) => `staff/${s.id}/${f.name}`));
  }
  if (e2eStaff?.length) await sb.from("staff").delete().in("id", e2eStaff.map((s) => s.id));
  await cleanupUsers();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed. Screenshots: ${OUT}/`);
process.exitCode = failed ? 1 : 0;
