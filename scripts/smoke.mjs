/**
 * Behaviour smoke tests for the port (and a few side-by-side checks against the approved HTML).
 *   npm run build && npm start      then      npm run smoke
 * Env: APP_URL (default http://localhost:3100), ORIGINAL_DIR (default ../Brandlix-Master/01-APPROVED-WEBSITE).
 */
import { chromium } from "playwright-core";
import path from "node:path";
import { pathToFileURL } from "node:url";

const APP = (process.env.APP_URL ?? "http://localhost:3100").replace(/\/$/, "");
const ORIGINAL = path.resolve(process.env.ORIGINAL_DIR ?? "../Brandlix-Master/01-APPROVED-WEBSITE");
const orig = (file) => pathToFileURL(path.join(ORIGINAL, file)).href;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
/** Performance notes from the software WebGL driver (SwiftShader) when canvases are read back; not page errors. */
const isDriverNote = (text) => /GL Driver Message|GPU stall due to ReadPixels/.test(text);
async function open(url, { width = 1440, height = 900, reduced = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: reduced ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  const errors = [];
  const notes = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() !== "error" && m.type() !== "warning") return;
    (isDriverNote(m.text()) ? notes : errors).push(`${m.type()}: ${m.text()}`);
  });
  await page.goto(url, { waitUntil: "load" });
  return { ctx, page, errors, notes };
}
const homeReady = (page) => page.waitForFunction(() => document.documentElement.classList.contains("ready"), null, { timeout: 60000 });

// 1. every page loads cleanly, has its title, and the skip link has a target
for (const [route, title] of [["/", "Brandlix — Graphic design & branding studio"], ["/studio", "Studio — Brandlix"], ["/contact", "Contact — Brandlix"]]) {
  for (const width of [1440, 390]) {
    const { ctx, page, errors } = await open(APP + route + (route === "/" ? "?3d=0" : ""), { width, height: width === 390 ? 844 : 900 });
    if (route === "/") await homeReady(page);
    await sleep(1500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(`${route} @${width}: no console errors or warnings`, errors.length === 0, errors.join(" | "));
    check(`${route} @${width}: no horizontal overflow`, overflow <= 0, `${overflow}px`);
    check(`${route} @${width}: title`, (await page.title()) === title, await page.title());
    check(`${route} @${width}: skip link target #main exists`, await page.evaluate(() => !!document.getElementById("main")));
    await ctx.close();
  }
}

// 2. homepage: 3D path, 2D fallback, logos
{
  const { ctx, page, errors, notes } = await open(APP + "/?3d=1");
  await homeReady(page);
  await sleep(2500);
  const s = await page.evaluate(() => ({ has3d: document.documentElement.classList.contains("has3d"), logos: [...document.querySelectorAll("img.blogo")].map((i) => i.src.slice(0, 22)), canvas: getComputedStyle(document.getElementById("gl")).display }));
  check("home ?3d=1: 3D layer active", s.has3d && s.canvas !== "none");
  check("home: 6 brand logos painted after fonts load", s.logos.length === 6 && s.logos.every((x) => x.startsWith("data:image/png")), s.logos.join(","));
  check("home ?3d=1: no errors (software-GL driver notes excluded)", errors.length === 0, errors.join(" | "));
  await ctx.close(); // one software-WebGL page at a time
  const o = await open(orig("index.html") + "?3d=1");
  await homeReady(o.page);
  await sleep(2500);
  // the driver emits these on its own schedule: give the original a few more seconds before comparing
  for (let i = 0; i < 11 && notes.length && !o.notes.length; i++) await sleep(500);
  // Software-GL driver notes (SwiftShader) come and go with timing; report them, never fail on them.
  console.log(`NOTE  software-GL driver notes: port ${notes.length}, original ${o.notes.length} (environmental, not page errors)`);
  await o.ctx.close();
}
{
  const { ctx, page } = await open(APP + "/?3d=0");
  await homeReady(page);
  const s = await page.evaluate(() => ({ no3d: document.documentElement.classList.contains("no3d"), filled: [...document.querySelectorAll(".fb")].filter((e) => e.innerHTML.includes("<svg")).length, total: document.querySelectorAll(".fb").length }));
  check("home ?3d=0: 2D fallback mockups fill every slot", s.no3d && s.filled === s.total && s.total === 14, `${s.filled}/${s.total}`);
  await ctx.close();
}

// 3. mobile menu: open, focus, trap, Escape
{
  const { ctx, page } = await open(APP + "/studio", { width: 390, height: 844 });
  await sleep(800);
  await page.click(".menu-btn");
  await sleep(200);
  let s = await page.evaluate(() => ({ open: document.querySelector(".mm").classList.contains("open"), expanded: document.querySelector(".menu-btn").getAttribute("aria-expanded"), hidden: document.querySelector(".mm").getAttribute("aria-hidden"), overflow: document.body.style.overflow, focus: document.activeElement?.className }));
  check("menu opens with aria-expanded=true, aria-hidden=false, page scroll locked", s.open && s.expanded === "true" && s.hidden === "false" && s.overflow === "hidden");
  check("menu moves focus to Close", s.focus === "mm-close", s.focus);
  await page.keyboard.press("Shift+Tab"); // Close -> logo (first item)
  await page.keyboard.press("Shift+Tab"); // logo -> wraps to the last item (email link)
  check("focus trap: Shift+Tab on the first item wraps to the last", await page.evaluate(() => document.activeElement?.closest(".mm-foot") !== null));
  await page.keyboard.press("Tab"); // last -> wraps to the first item
  check("focus trap: Tab on the last item wraps to the first", await page.evaluate(() => document.activeElement?.matches(".mm-top .logo")));
  await page.keyboard.press("Escape");
  await sleep(200);
  s = await page.evaluate(() => ({ open: document.querySelector(".mm").classList.contains("open"), focus: document.activeElement?.className, overflow: document.body.style.overflow }));
  check("Escape closes the menu, unlocks scroll, returns focus to Menu", !s.open && s.focus === "menu-btn" && s.overflow === "", JSON.stringify(s));
  await ctx.close();
}

// 4. same-page nav link on the homepage: original leaves the ink panel covering the page; the port scrolls.
//    Plain URLs as a visitor would have them (a query string would turn the original's jump into a full reload).
for (const [label, url] of [["original", orig("index.html")], ["port", APP + "/"]]) {
  const { ctx, page } = await open(url);
  await homeReady(page);
  await sleep(1200);
  await page.click('.nav nav a[data-nav="work"]');
  await sleep(2500);
  const s = await page.evaluate(() => ({ cls: document.querySelector(".pt").className, workTop: Math.round(document.getElementById("work").getBoundingClientRect().top) }));
  if (label === "original") check("original homepage: nav 'Work' leaves the ink panel covering the page (bug confirmed)", s.cls.includes("go-in"), JSON.stringify(s));
  else check("port homepage: nav 'Work' scrolls to #work, no panel", !s.cls.includes("go-in") && Math.abs(s.workTop) < 40, JSON.stringify(s));
  await ctx.close();
}

// 5. page transition across pages (studio -> contact)
{
  const { ctx, page } = await open(APP + "/studio");
  await sleep(800);
  await page.click('.nav nav a[data-nav="contact"]');
  await sleep(150);
  const out = await page.evaluate(() => ({ cls: document.querySelector(".pt").className, title: document.querySelector(".pt b").textContent }));
  check("leaving: ink panel wipes up with the next page's title", out.cls.includes("go-in") && out.title === "Contact", JSON.stringify(out));
  await page.waitForURL(/\/contact$/, { timeout: 10000 });
  const inn = await page.evaluate(() => ({ cls: document.querySelector(".pt").className, stored: sessionStorage.getItem("bx-pt") }));
  check("arriving: panel covers on first paint, then lifts; storage cleared", inn.cls.includes("cover") && inn.stored === null, JSON.stringify(inn));
  await sleep(1300);
  check("arriving: panel reset after the lift", await page.evaluate(() => document.querySelector(".pt").className === "pt"));
  await ctx.close();
}

// 6. --ease: original homepage menu had no transition; port has the intended .6s
for (const [label, url] of [["original", orig("index.html") + "?3d=0"], ["port", APP + "/?3d=0"]]) {
  const { ctx, page } = await open(url, { width: 390, height: 844 });
  const d = await page.evaluate(() => getComputedStyle(document.querySelector(".mm")).transitionDuration);
  check(`${label} homepage: mobile menu transition-duration`, label === "original" ? d === "0s" : d === "0.6s", d);
  await ctx.close();
}

// 7. reduced motion: no Lenis, steps still advance, headlines visible without animation
{
  const { ctx, page } = await open(APP + "/?3d=0", { reduced: true });
  await homeReady(page);
  await page.evaluate(() => window.__goY("#philo", 0.6));
  await sleep(500);
  const s = await page.evaluate(() => ({ lenis: document.documentElement.classList.contains("lenis"), step: [...document.querySelectorAll("#philo .ps")].findIndex((e) => e.classList.contains("on")), h1: getComputedStyle(document.querySelector(".hero h1")).opacity }));
  check("reduced motion: no smooth-scroll library, philosophy step follows scroll, hero text visible", !s.lenis && s.step === 2 && s.h1 === "1", JSON.stringify(s));
  await ctx.close();
}

// 8. Contact brief: validation, review, and the exact same mailto as the original
async function runBrief(url) {
  const { ctx, page } = await open(url);
  await sleep(800);
  await page.click("#nextb");
  const err1 = await page.textContent("#err");
  await page.click("text=Packaging design"); await page.click("text=Brand identity"); await page.click("#nextb");
  await page.click("text=₹50,000 – ₹1,50,000"); await page.click("#nextb");
  await page.click("text=Within 1–2 months"); await page.click("#nextb");
  await page.fill("input[name=name]", "Asha Rao");
  await page.click("#nextb");
  const err4 = await page.textContent("#err");
  await page.fill("input[name=email]", "asha@example.com");
  await page.fill("input[name=company]", "Kettle & Crumb <test>");
  await page.fill("textarea[name=msg]", "Rebrand & packaging.\nTwo lines.");
  await page.keyboard.press("Enter"); // Enter inside the textarea must not advance
  await page.fill("input[name=company]", "Kettle & Crumb <test>");
  await page.press("input[name=company]", "Enter"); // Enter in an input advances
  await sleep(300);
  // Without Supabase the page is the approved one: #send is the mailto link and the copy box is shown.
  // With Supabase ("online"), #send stores the brief; the same mailto is the "send it from your email
  // app" link, and the copy box appears only if sending fails (covered by npm run e2e:admin).
  const s = await page.evaluate(() => ({
    online: document.getElementById("send").tagName === "BUTTON",
    stepn: document.getElementById("stepn").textContent,
    href: document.getElementById("send").getAttribute("href") ?? document.querySelector("#sum ~ .fallback a[href^='mailto:']")?.getAttribute("href") ?? null,
    copy: document.getElementById("fbtext")?.value ?? null,
    summary: [...document.querySelectorAll("#sum dd")].map((d) => d.textContent),
    focus: document.activeElement?.getAttribute("data-step"),
  }));
  await ctx.close();
  return { err1, err4, ...s };
}
const bo = await runBrief(orig("contact.html"));
const bp = await runBrief(APP + "/contact");
check("brief: step-1 validation message matches original", bp.err1 === bo.err1 && bp.err1 === "Choose at least one option.", bp.err1);
check("brief: email validation message matches original", bp.err4 === bo.err4 && bp.err4 === "Please add a valid email.", bp.err4);
check("brief: review step reached and focused", bp.stepn === "Review" && bp.focus === "5", `${bp.stepn} focus=${bp.focus}`);
// The approved HTML still has the placeholder address; the port uses the owner's real one (src/config/site.ts).
const sameEmail = (s) => (s ?? "").replace(/hello(?:@|%40)brandlix\.example/g, "EMAIL").replace(/brandlix55(?:@|%40)gmail\.com/g, "EMAIL");
check(`brief: mailto link identical to original apart from the real email${bp.online ? " (online mode: the email-app link)" : ""}`, sameEmail(bp.href) === sameEmail(bo.href), (bp.href ?? "missing").slice(0, 120));
if (bp.online) console.log("SKIP  brief: copy-text fallback (online mode shows it only after a failed send; e2e:admin covers sending)");
else check("brief: copy-text fallback identical to original apart from the real email", sameEmail(bp.copy) === sameEmail(bo.copy));
check("brief: summary identical to original (escaped, in on-screen order)", JSON.stringify(bp.summary) === JSON.stringify(bo.summary), bp.summary.join(" | "));

// 9. toast: the original leaves a sliver of the toast visible after it hides
{
  const { ctx, page } = await open(orig("contact.html"));
  await page.click("[data-copy]");
  await sleep(3200);
  const visible = await page.evaluate(() => { const t = document.querySelector(".toast"); return t ? Math.round(innerHeight - t.getBoundingClientRect().top) : null; });
  check("original contact: hidden toast still shows a sliver at the bottom (bug confirmed)", visible > 0, `${visible}px visible`);
  await ctx.close();
}
{
  const { ctx, page } = await open(APP + "/contact");
  await sleep(800);
  await page.click("[data-copy]");
  await sleep(400);
  const shown = await page.evaluate(() => document.querySelector(".toast")?.classList.contains("on"));
  await sleep(2800);
  const visible = await page.evaluate(() => { const t = document.querySelector(".toast"); return t ? Math.round(innerHeight - t.getBoundingClientRect().top) : null; });
  check("port contact: toast shows, then hides completely", shown && visible <= 0, `${visible}px visible`);
  await ctx.close();
}

// 10. audit fixes (8 Dec 2026): italic headline not clipped; footers carry phone + WhatsApp; no dead social names
for (const path of ["/contact", "/studio"]) {
  const { ctx, page } = await open(APP + path);
  await sleep(2500);
  // every italic line on the page, revealed first: the italic text's box must sit inside its mask
  await page.evaluate(() => document.querySelectorAll(".ln").forEach((l) => l.classList.add("in")));
  await sleep(1300);
  const clipped = await page.evaluate(() => [...document.querySelectorAll(".ln")].filter((l) => {
    const em = l.querySelector("em");
    if (!em) return false;
    const r = document.createRange(); r.selectNodeContents(em);
    const t = r.getBoundingClientRect(), m = l.getBoundingClientRect();
    return t.bottom > m.bottom + 1 || t.right > m.right + 1;
  }).length);
  check(`${path}: italic headline lines fit their reveal mask (no clipped descenders)`, clipped === 0, `${clipped} clipped`);
  await ctx.close();
}
for (const path of ["/?3d=0", "/studio"]) {
  const { ctx, page } = await open(APP + path);
  await sleep(1200);
  const f = await page.evaluate(() => {
    const ft = [...document.querySelectorAll("footer")].pop();
    const links = [...ft.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    const deadSocial = [...ft.querySelectorAll("li")].filter((li) => /^(Instagram|Behance|LinkedIn)$/.test(li.textContent.trim()) && !li.querySelector("a")).length;
    return { tel: links.some((h) => h?.startsWith("tel:+918780327059")), wa: links.some((h) => h?.includes("wa.me/918780327059")), deadSocial };
  });
  check(`${path}: footer has the phone and WhatsApp links, and no unlinked social names`, f.tel && f.wa && f.deadSocial === 0, JSON.stringify(f));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
process.exitCode = failed.length ? 1 : 0;
