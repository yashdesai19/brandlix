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

  // delete task, then project, then client
  await page.goto(`${APP}/admin/tasks/${taskB}`);
  await page.check("input[name=confirm]");
  await Promise.all([page.waitForURL("**?notice=task-deleted"), page.click("text=Delete task")]);
  check("tasks: delete", !(await sb.from("tasks").select("id").eq("id", taskB).maybeSingle()).data);
  await page.check("input[name=confirm]");
  await Promise.all([page.waitForURL("**/admin/projects?notice=deleted"), page.click("text=Delete project")]);
  check("projects: delete removes the project and its tasks", !(await sb.from("tasks").select("id").eq("id", taskA).maybeSingle()).data);
  await page.goto(`${APP}/admin/clients/${clientId}`);
  await page.check("input[name=confirm]");
  await Promise.all([page.waitForURL("**/admin/clients?notice=deleted"), page.click("text=Delete client")]);
  check("clients: a client without projects can be deleted", !(await sb.from("clients").select("id").eq("id", clientId).maybeSingle()).data);

  // mobile: lists and board don't break the page
  {
    const { ctx: cm, page: pm } = await newPage({ width: 390, height: 844 });
    await login(pm, ADMIN);
    for (const path of ["/admin/staff", "/admin/clients", "/admin/projects", "/admin/tasks", "/admin/tasks?view=kanban"]) {
      await pm.goto(`${APP}${path}`);
      const ov = await pm.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(`mobile ${path}: no page-level horizontal overflow`, ov <= 0, `${ov}px`);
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
  // Phase 3 records (projects first: they reference clients and staff)
  const { data: e2eStaff } = await sb.from("staff").select("id, avatar_path").like("full_name", "E2E%");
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
