/**
 * Exploratory "try to break it" tests for the admin portal, against the LOCAL stack only:
 * double clicks, odd input, stale pages, expired sessions, races, rapid navigation.
 *   npm start   then   node scripts/chaos-test.mjs
 * Uses a throwaway admin and records named "CHAOS…", all removed at the end.
 */
import { chromium } from "playwright-core";
import { createClient } from "@supabase/supabase-js";
import { PNG } from "pngjs";

process.loadEnvFile(".env.local");
const APP = "http://localhost:3100";
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!/127\.0\.0\.1|localhost/.test(SUPA ?? "")) { console.error("Local stack only."); process.exit(1); }
const sb = createClient(SUPA, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const count = async (t, col, val) => (await sb.from(t).select("id", { count: "exact", head: true }).eq(col, val)).count;
const waitFor = async (fn, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(200); } return false; };

const EMAIL = "chaos-admin@brandlix.local", PASS = "Chaos-Pass-2026x";
for (const u of (await sb.auth.admin.listUsers({ perPage: 200 })).data.users) if (u.email === EMAIL) await sb.auth.admin.deleteUser(u.id);
const { data: acct } = await sb.auth.admin.createUser({ email: EMAIL, password: PASS, email_confirm: true });
await sb.from("profiles").update({ role: "admin", full_name: "Chaos Admin" }).eq("id", acct.user.id);

const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const dialogs = [];
async function newCtx(viewport = { width: 1536, height: 730 }) {
  const ctx = await browser.newContext({ viewport });
  ctx.on("page", (p) => wire(p));
  return ctx;
}
function wire(p) {
  p.on("pageerror", (e) => errors.push(`${p.url()} :: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error") errors.push(`${p.url()} :: ${m.text()}`); });
  p.on("dialog", (d) => { dialogs.push(d.message()); d.dismiss(); });
}
async function login(page) {
  await page.goto(`${APP}/admin/login`);
  await page.fill("#email", EMAIL); await page.fill("#password", PASS);
  await Promise.all([page.waitForURL("**/admin/dashboard"), page.click("button[type=submit]")]);
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const fail500 = async (page) => /Application error|Internal Server Error|This page couldn.t load/i.test(await page.textContent("body") ?? "");

const ctx = await newCtx();
const page = await ctx.newPage(); wire(page);
try {
  await login(page);
  const seedClient = (await sb.from("clients").select("id").limit(1).single()).data.id;
  const seedStaff = (await sb.from("staff").select("id").eq("status", "active").limit(1).single()).data.id;

  // ============ 1. double clicks must not create duplicates ============
  await page.goto(`${APP}/admin/staff/new`);
  await page.fill("#full_name", "CHAOS Double Staff");
  await page.dblclick("main button:has-text('Add person')");
  await page.waitForURL(/\/admin\/staff\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
  await sleep(1500);
  check("double-click 'Add person' creates one person", (await count("staff", "full_name", "CHAOS Double Staff")) === 1, String(await count("staff", "full_name", "CHAOS Double Staff")));

  await page.goto(`${APP}/admin/clients/new`);
  await page.fill("#company_name", "CHAOS Double Client");
  await page.dblclick("main button:has-text('Add client')");
  await page.waitForURL(/\/admin\/clients\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
  await sleep(1500);
  check("double-click 'Add client' creates one client", (await count("clients", "company_name", "CHAOS Double Client")) === 1);
  const chaosClient = (await sb.from("clients").select("id").eq("company_name", "CHAOS Double Client").limit(1).single()).data.id;

  await page.goto(`${APP}/admin/projects/new?client=${chaosClient}`);
  await page.fill("#name", "CHAOS Double Project");
  await page.dblclick("main button:has-text('Create project')");
  await page.waitForURL(/\/admin\/projects\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
  await sleep(1500);
  check("double-click 'Create project' creates one project", (await count("projects", "name", "CHAOS Double Project")) === 1);
  const chaosProject = (await sb.from("projects").select("id").eq("name", "CHAOS Double Project").limit(1).single()).data.id;

  await page.goto(`${APP}/admin/tasks/new?project=${chaosProject}`);
  await page.fill("#title", "CHAOS Double Task");
  await page.dblclick("main button:has-text('Create task')");
  await page.waitForURL(/\/admin\/tasks\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
  await sleep(1500);
  check("double-click 'Create task' creates one task", (await count("tasks", "title", "CHAOS Double Task")) === 1);

  await page.goto(`${APP}/admin/meetings/new`);
  await page.fill("#title", "CHAOS Double Meeting");
  await page.dblclick("main button:has-text('Schedule meeting')");
  await page.waitForURL(/\/admin\/meetings\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
  await sleep(1500);
  check("double-click 'Schedule meeting' creates one meeting", (await count("meetings", "title", "CHAOS Double Meeting")) === 1);

  await page.goto(`${APP}/admin/payments/new?staff=${seedStaff}`);
  await page.fill("#description", "CHAOS Double Work");
  await page.fill("#rate_paise", "1000");
  await page.dblclick("main button:has-text('Add work entry')");
  await page.waitForURL(/\/admin\/payments\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
  await sleep(1500);
  check("double-click 'Add work entry' creates one entry", (await count("work_entries", "description", "CHAOS Double Work")) === 1);
  const chaosEntry = (await sb.from("work_entries").select("id").eq("description", "CHAOS Double Work").limit(1).single()).data.id;

  await page.goto(`${APP}/admin/payments/${chaosEntry}`);
  await page.fill("#amount_paise", "100");
  await page.dblclick("main button:has-text('Record payment')");
  await sleep(3000);
  check("double-click 'Record payment' records one payment", (await count("payouts", "work_entry_id", chaosEntry)) === 1, String(await count("payouts", "work_entry_id", chaosEntry)));

  await page.goto(`${APP}/admin/daily-reports/new?staff=${seedStaff}`);
  await page.fill("#completed_work", "CHAOS Double Report");
  await page.dblclick("main button:has-text('Save report')");
  await page.waitForURL(/notice=saved/, { timeout: 15000 }).catch(() => {});
  await sleep(1500);
  check("double-click 'Save report' creates one report", (await count("daily_reports", "completed_work", "CHAOS Double Report")) === 1);

  await page.goto(`${APP}/admin/messages`);
  await page.fill("#body", "CHAOS Double Message");
  await page.dblclick("main button:has-text('Post')");
  await sleep(3000);
  check("double-click 'Post' posts one message", (await count("messages", "body", "CHAOS Double Message")) === 1, String(await count("messages", "body", "CHAOS Double Message")));

  const png = new PNG({ width: 40, height: 40 }); png.data.fill(90);
  await page.goto(`${APP}/admin/files/new?project=${chaosProject}`);
  await page.setInputFiles("#file", { name: "chaos.png", mimeType: "image/png", buffer: PNG.sync.write(png) });
  await page.fill("#title", "CHAOS Double Upload");
  await page.dblclick("main button[type=submit]:has-text('Upload')");
  await page.waitForURL(/\/admin\/files\/[0-9a-f-]{36}/, { timeout: 20000 }).catch(() => {});
  await sleep(2000);
  check("double-click 'Upload' uploads one file", (await count("file_assets", "title", "CHAOS Double Upload")) === 1, String(await count("file_assets", "title", "CHAOS Double Upload")));

  // ============ 2. odd input ============
  const xss = `<img src=x onerror="alert('xss')"><script>alert(1)</script>`;
  await page.goto(`${APP}/admin/clients/new`);
  await page.fill("#company_name", `CHAOS ${xss}`);
  await page.fill("#notes", `CHAOS ${xss}\n${"line ".repeat(50)}`);
  await Promise.all([page.waitForURL(/\/admin\/clients\/[0-9a-f-]{36}/, { timeout: 15000 }), page.click("main button:has-text('Add client')")]);
  await sleep(800);
  check("HTML/script in names is shown as text, never run", dialogs.length === 0 && ((await page.textContent("h1")) ?? "").includes("<script>"));

  const longWord = "CHAOS" + "Superlongunbrokenword".repeat(7);
  await page.goto(`${APP}/admin/clients/new`);
  await page.fill("#company_name", longWord.slice(0, 160));
  await page.fill("#notes", "CHAOS " + "https://example.com/" + "x".repeat(400));
  await Promise.all([page.waitForURL(/\/admin\/clients\/[0-9a-f-]{36}/, { timeout: 15000 }), page.click("main button:has-text('Add client')")]);
  const longClientUrl = page.url().split("?")[0];
  check("very long unbroken name: client page has no horizontal overflow (laptop)", (await overflow(page)) <= 0, `${await overflow(page)}px`);
  await page.goto(`${APP}/admin/clients?q=CHAOSSuper`);
  check("very long unbroken name: client list has no page overflow", (await overflow(page)) <= 0, `${await overflow(page)}px`);
  {
    const m = await ctx.newPage(); await m.setViewportSize({ width: 390, height: 844 });
    await m.goto(longClientUrl);
    check("very long unbroken name: client page has no overflow on a phone", (await overflow(m)) <= 0, `${await overflow(m)}px`);
    await m.goto(`${APP}/admin/projects/${chaosProject}`);
    check("project page has no overflow on a phone", (await overflow(m)) <= 0, `${await overflow(m)}px`);
    await m.close();
  }

  await page.goto(`${APP}/admin/staff/new`);
  await page.fill("#full_name", "CHAOS Emoji 🎨 Śrīdevī 中文");
  await page.fill("#skills", "Logo 🎨, Typography, Typography, , ");
  await Promise.all([page.waitForURL(/\/admin\/staff\/[0-9a-f-]{36}/, { timeout: 15000 }), page.click("main button:has-text('Add person')")]);
  const emo = (await sb.from("staff").select("full_name, skills").like("full_name", "CHAOS Emoji%").single()).data;
  check("unicode/emoji names and skills are stored as typed; duplicate/empty skills dropped", emo.full_name === "CHAOS Emoji 🎨 Śrīdevī 中文" && emo.skills.join("|") === "Logo 🎨|Typography", emo.skills.join("|"));

  for (const [rate, label] of [["1e5", "scientific"], ["-500", "negative"], ["12.345", "3 decimals"], ["abc", "letters"]]) {
    await page.goto(`${APP}/admin/payments/new?staff=${seedStaff}`);
    await page.fill("#description", "CHAOS Bad Rate");
    await page.fill("#rate_paise", rate);
    await page.click("main button:has-text('Add work entry')");
    await sleep(1500);
    check(`rate "${rate}" (${label}) is refused with a message`, new URL(page.url()).pathname === "/admin/payments/new" && ((await page.textContent("main")) ?? "").includes("must be an amount"));
  }
  await page.goto(`${APP}/admin/payments/new?staff=${seedStaff}`);
  await page.fill("#description", "CHAOS Huge");
  await page.fill("#rate_paise", "9999999999.99");
  await page.fill("#quantity", "99999999.99");
  await page.click("main button:has-text('Add work entry')");
  await sleep(2500);
  check("an absurdly large amount gets a message, not a crash", !(await fail500(page)) && ((await page.locator("main [role=alert]").count()) > 0 || /\/admin\/payments\/[0-9a-f-]{36}/.test(page.url())), page.url());

  await page.goto(`${APP}/admin/meetings/new`);
  await page.fill("#title", "CHAOS Late Meeting");
  await page.fill("#start_time", "23:30"); await page.fill("#end_time", "00:30");
  await page.click("main button:has-text('Schedule meeting')");
  await sleep(1500);
  check("a meeting past midnight is explained, not silently wrong", ((await page.textContent("main")) ?? "").includes("end after it starts"));

  await page.goto(`${APP}/admin/files/new?project=${chaosProject}`);
  await page.setInputFiles("#file", { name: "empty.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(0) });
  await page.click("main button[type=submit]:has-text('Upload')");
  await sleep(1500);
  check("an empty (0-byte) file is refused", ((await page.textContent("main")) ?? "").toLowerCase().includes("empty"));

  await page.goto(`${APP}/admin/tasks/new?project=${chaosProject}`);
  await page.fill("#title", "   ");
  await page.click("main button:has-text('Create task')");
  await sleep(1500);
  check("a title of only spaces is refused", ((await page.textContent("main")) ?? "").includes("Task title is required"));

  // ============ 3. stale pages ============
  const { data: staleP } = await sb.from("projects").insert({ client_id: chaosClient, name: "CHAOS Stale Project" }).select("id").single();
  await page.goto(`${APP}/admin/projects/${staleP.id}/edit`);
  await sb.from("projects").delete().eq("id", staleP.id);
  await page.fill("#name", "CHAOS Stale Project edited");
  await page.click("main button:has-text('Save changes')");
  await sleep(2000);
  check("saving a project deleted in another tab shows a message, not a crash", !(await fail500(page)) && (await page.locator("main [role=alert]").count()) > 0 && !(await count("projects", "name", "CHAOS Stale Project edited")));

  const { data: staleT } = await sb.from("tasks").insert({ project_id: chaosProject, title: "CHAOS Stale Task" }).select("id").single();
  await page.goto(`${APP}/admin/tasks/${staleT.id}`);
  await sb.from("tasks").delete().eq("id", staleT.id);
  await page.check("form:has(button:has-text('Delete task')) input[name=confirm]");
  await page.click("main button:has-text('Delete task')");
  await sleep(2500);
  check("deleting a task that's already gone doesn't crash", !(await fail500(page)), page.url());

  const { data: staleS } = await sb.from("staff").insert({ full_name: "CHAOS Stale Staff", work_type: "freelance" }).select("id").single();
  await page.goto(`${APP}/admin/staff/${staleS.id}/edit`);
  await sb.from("staff").delete().eq("id", staleS.id);
  await page.fill("#phone", "12345678");
  await page.click("main button:has-text('Save changes')");
  await sleep(2000);
  check("saving a person deleted in another tab shows a message", !(await fail500(page)) && (await page.locator("main [role=alert]").count()) > 0);

  await page.goto(`${APP}/admin/payments/${chaosEntry}`);
  await sb.from("payouts").delete().eq("work_entry_id", chaosEntry);
  await sb.from("work_entries").delete().eq("id", chaosEntry);
  await page.fill("#amount_paise", "10");
  await page.click("main button:has-text('Record payment')");
  await sleep(2000);
  check("paying against work deleted in another tab shows a message", !(await fail500(page)) && ((await page.textContent("main")) ?? "").includes("no longer exists"));

  // ============ 4. two tabs paying the full balance at once ============
  {
    const { data: w } = await sb.from("work_entries").insert({ staff_id: seedStaff, description: "CHAOS Race Work", rate_type: "per_project", rate_paise: 100000, quantity: 1 }).select("id").single();
    const t1 = await ctx.newPage(); const t2 = await ctx.newPage();
    await Promise.all([t1.goto(`${APP}/admin/payments/${w.id}`), t2.goto(`${APP}/admin/payments/${w.id}`)]);
    await t1.fill("#amount_paise", "1000"); await t2.fill("#amount_paise", "1000");
    await Promise.all([t1.click("main button:has-text('Record payment')"), t2.click("main button:has-text('Record payment')")]);
    await sleep(3500);
    const paid = (await sb.from("payouts").select("amount_paise").eq("work_entry_id", w.id)).data.reduce((s, r) => s + r.amount_paise, 0);
    check("two tabs paying the whole balance at once never overpay", paid === 100000, `paid ${paid}`);
    const msgs = (await t1.textContent("main")) + (await t2.textContent("main"));
    check("…and the losing tab says why", /more than the remaining balance|Fully paid/.test(msgs));
    await t1.close(); await t2.close();
  }

  // ============ 5. expired session ============
  {
    const a = await ctx.newPage(); const b = await ctx.newPage();
    await a.goto(`${APP}/admin/clients/new`);
    await b.goto(`${APP}/admin/dashboard`);
    await Promise.all([b.waitForURL(/login/), b.click("text=Sign out")]);
    await a.fill("#company_name", "CHAOS After Signout");
    await a.click("main button:has-text('Add client')");
    await a.waitForURL(/\/admin\/login/, { timeout: 15000 }).catch(() => {});
    check("submitting a form after signing out elsewhere goes to the login page and saves nothing",
      new URL(a.url()).pathname === "/admin/login" && !(await count("clients", "company_name", "CHAOS After Signout")), a.url());
    await a.close(); await b.close();
    await login(page);
  }

  // ============ 6. rapid interactions ============
  {
    const { data: rt } = await sb.from("tasks").insert({ project_id: chaosProject, title: "CHAOS Rapid Card" }).select("id").single();
    await page.goto(`${APP}/admin/tasks?view=kanban&project=${chaosProject}`);
    await page.waitForSelector(`[data-card='${rt.id}']`);
    for (const s of ["in_progress", "submitted", "revision_required", "completed", "todo", "in_progress"]) {
      await page.selectOption(`[data-card='${rt.id}'] select`, s).catch(() => {});
      await sleep(60);
    }
    await sleep(3000);
    const final = (await sb.from("tasks").select("status").eq("id", rt.id).single()).data.status;
    await page.reload(); await page.waitForSelector(`[data-card='${rt.id}']`);
    const col = await page.evaluate((id) => document.querySelector(`[data-card='${id}']`)?.closest("[data-column]")?.getAttribute("data-column"), rt.id);
    check("rapid 'Move to' changes end in the last choice, and the board matches the database", final === "in_progress" && col === final, `db ${final}, board ${col}`);
  }
  {
    const links = ["dashboard", "staff", "clients", "projects", "tasks", "meetings", "files", "payments", "messages", "daily-reports", "reports", "inquiries", "settings"];
    await page.goto(`${APP}/admin/dashboard`);
    for (const l of links) await page.click(`nav[aria-label=Admin] a[href='/admin/${l}']`, { noWaitAfter: true }).catch(() => {});
    await page.waitForURL("**/admin/settings", { timeout: 15000 }).catch(() => {});
    await sleep(1000);
    check("clicking through the whole sidebar fast lands on the last page", new URL(page.url()).pathname === "/admin/settings" && !(await fail500(page)));
  }
  {
    const m = await ctx.newPage(); await m.setViewportSize({ width: 390, height: 844 });
    await m.goto(`${APP}/admin/dashboard`);
    for (let i = 0; i < 6; i++) { await m.click("button[aria-controls=admin-drawer]"); await m.keyboard.press("Escape"); }
    check("mobile menu survives rapid open/close", !(await m.isVisible("#admin-drawer")) && await m.evaluate(() => document.body.style.overflow === ""));
    await m.close();
  }
  {
    await page.goto(`${APP}/admin/staff?page=50`);
    const txt = (await page.textContent("main")) ?? "";
    check("a page number past the end doesn't claim there are no staff", !txt.includes("No staff or freelancers yet"), txt.match(/No [a-z &]+ yet|Nobody matches[^.]*/)?.[0] ?? "");
    await page.goto(`${APP}/admin/projects?page=50`);
    check("…same for projects", !((await page.textContent("main")) ?? "").includes("No projects yet"));
  }
  {
    await page.goto(`${APP}/admin/projects/${chaosProject}`);
    await page.goBack().catch(() => {}); await page.goForward().catch(() => {});
    await page.waitForLoadState("load"); await page.reload();
    check("back / forward / reload on a detail page", !(await fail500(page)) && ((await page.textContent("h1")) ?? "").includes("CHAOS Double Project"));
  }
} finally {
  // cleanup
  const { data: ps } = await sb.from("projects").select("id").like("name", "CHAOS%");
  for (const p of ps ?? []) {
    const { data: folders } = await sb.storage.from("project-files").list(`projects/${p.id}`);
    for (const f of folders ?? []) {
      const { data: objs } = await sb.storage.from("project-files").list(`projects/${p.id}/${f.name}`);
      if (objs?.length) await sb.storage.from("project-files").remove(objs.map((o) => `projects/${p.id}/${f.name}/${o.name}`));
    }
  }
  const { data: we } = await sb.from("work_entries").select("id").like("description", "CHAOS%");
  if (we?.length) { await sb.from("payouts").delete().in("work_entry_id", we.map((w) => w.id)); await sb.from("work_entries").delete().in("id", we.map((w) => w.id)); }
  await sb.from("daily_reports").delete().like("completed_work", "CHAOS%");
  await sb.from("messages").delete().like("body", "CHAOS%");
  await sb.from("meetings").delete().like("title", "CHAOS%");
  await sb.from("projects").delete().like("name", "CHAOS%");
  await sb.from("clients").delete().like("company_name", "CHAOS%");
  await sb.from("staff").delete().like("full_name", "CHAOS%");
  await browser.close();
  await sb.auth.admin.deleteUser(acct.user.id);
}
const real = errors.filter((e) => !/Failed to load resource: the server responded with a status of 40[34]/.test(e));
check("no page errors or console errors during all of the above", real.length === 0, real.slice(0, 4).join(" | "));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed.`);
process.exitCode = failed ? 1 : 0;
