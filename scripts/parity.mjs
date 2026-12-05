/**
 * Visual parity check: the approved HTML pages (file://) vs this Next.js port, in the same browser,
 * at the same viewport sizes and scroll positions, compared pixel by pixel.
 *
 *   npm run build && npm start          # port 3100
 *   npm run parity                      # all widths;  npm run parity -- --quick  (1440 + 390)
 *
 * Env: APP_URL (default http://localhost:3100), ORIGINAL_DIR (default ../Brandlix-Master/01-APPROVED-WEBSITE).
 * Uses the system Chrome (no browser download). WebGL runs on SwiftShader, so 3D frames are deterministic
 * with ?3d=1&snap=1 (no easing, no auto-fallback). Report: parity-report/report.md (+ diff images).
 */
import { chromium } from "playwright-core";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const args = new Set(process.argv.slice(2));
/** --only=<text>: run only shots whose id (page-mode-width-name) contains <text>, e.g. --only=home-3d-1440 */
const ONLY = [...args].find((a) => a.startsWith("--only="))?.slice(7) ?? "";
const APP = (process.env.APP_URL ?? "http://localhost:3100").replace(/\/$/, "");
const ORIGINAL = path.resolve(process.env.ORIGINAL_DIR ?? "../Brandlix-Master/01-APPROVED-WEBSITE");
const OUT = path.resolve("parity-report");
const VIEWPORTS = { 1440: 900, 1024: 768, 768: 1024, 390: 844 };
const WIDTHS = args.has("--quick") ? [1440, 390] : [1440, 1024, 768, 390];
const FAIL_RATIO = 0.005; // a shot fails if more than 0.5 % of its pixels differ
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const brands = ["lumora", "bruvo", "orchard", "nestwell", "fennec", "mira"];
const homeShots = [
  ["01-hero", null],
  ["02a-philo", ["goY", "#philo", 0.1]], ["02b-philo", ["goY", "#philo", 0.35]], ["02c-philo", ["goY", "#philo", 0.6]], ["02d-philo", ["goY", "#philo", 0.9]],
  ["03-work", ["goto", "#work", 0.5]],
  ...brands.map((k) => [`03-${k}`, ["goto", `#p-${k}`, 0.5]]),
  ...[1, 2, 3, 4, 5, 6].map((n) => [`04-svc${n}`, ["goto", `#svc${n}`, 0.5]]),
  ["05a-proc", ["goY", "#process", 0.05]], ["05b-proc", ["goY", "#process", 0.45]], ["05c-proc", ["goY", "#process", 0.95]],
  ["06-cta", ["goto", "#cta", 0.5]], ["06b-foot", ["goto", "footer", 0.5]],
];
const sectionShots = (sels) => sels.map((s, i) => [`${String(i + 1).padStart(2, "0")}-${s.replace(/[^a-z]/gi, "")}`, ["top", s]]);

const SUITES = [
  { page: "home", mode: "3d", original: "index.html", port: "/", query: "?3d=1&snap=1&lenis=0", shots: homeShots, home: true },
  { page: "home", mode: "2d", original: "index.html", port: "/", query: "?3d=0&snap=1&lenis=0", shots: homeShots, home: true, widths: [1440, 390] },
  { page: "studio", mode: "page", original: "studio.html", port: "/studio", query: "", shots: sectionShots([".hero", ".mani", ".about", ".still", ".disc", ".how", ".ctaband", "footer"]) },
  { page: "contact", mode: "page", original: "contact.html", port: "/contact", query: "", shots: [...sectionShots([".hero", "#brief", ".other", ".next", "footer"]), ["06-review", ["brief"]]] },
  { page: "home", mode: "reduced", original: "index.html", port: "/", query: "?lenis=0&3d=0", shots: [["01-hero", null], ["02-philo", ["goY", "#philo", 0.6]], ["03-lumora", ["goto", "#p-lumora", 0.5]]], home: true, reduced: true, widths: [1440] },
];

async function ready(page, suite) {
  if (suite.home) {
    await page.waitForFunction(() => document.documentElement.classList.contains("ready"), null, { timeout: 60000 });
    await sleep(suite.reduced ? 800 : 3200); // hero intro animation
  } else {
    await page.evaluate(() => document.fonts.ready);
    await sleep(1800);
  }
}

async function step(page, action) {
  if (!action) return;
  const [kind, sel, f] = action;
  if (kind === "goto") await page.evaluate(([s, x]) => window.__goto(s, x), [sel, f]);
  else if (kind === "goY") await page.evaluate(([s, x]) => window.__goY(s, x), [sel, f]);
  else if (kind === "top") {
    await page.evaluate((s) => {
      const el = document.querySelector(s);
      const max = document.documentElement.scrollHeight - innerHeight;
      window.scrollTo({ top: Math.min(el.getBoundingClientRect().top + scrollY, max), behavior: "instant" });
    }, sel);
  } else if (kind === "brief") {
    // fill the guided brief identically on both pages, then capture the review step
    await page.evaluate(() => window.scrollTo({ top: document.querySelector("#brief").getBoundingClientRect().top + scrollY - 80, behavior: "instant" }));
    await page.click("text=Brand identity"); await page.click("text=Packaging design"); await page.click("#nextb");
    await page.click("text=Not sure — please advise"); await page.click("#nextb");
    await page.click("text=Flexible"); await page.click("#nextb");
    await page.fill("input[name=name]", "Test Person"); await page.fill("input[name=email]", "test@example.com");
    await page.fill("input[name=company]", "Kettle & Crumb"); await page.fill("textarea[name=msg]", "A bakery brand."); await page.click("#nextb");
    await sleep(1500); // the brief smooth-scrolls itself into view on the review step; let that finish first
    // approach the target from above on both pages, so the nav bar ends in the same (hidden) state
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await sleep(150);
    await page.evaluate(() => window.scrollTo({ top: document.querySelector("#brief").getBoundingClientRect().top + scrollY - 80, behavior: "instant" }));
  }
}

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist", "--hide-scrollbars"] });
if (!ONLY) fs.rmSync(OUT, { recursive: true, force: true }); // filtered runs keep the last full report
fs.mkdirSync(OUT, { recursive: true });
const rows = [];
const errors = [];

for (const suite of SUITES) {
  for (const width of suite.widths ?? WIDTHS) {
    const shots = suite.shots.filter(([name]) => `${suite.page}-${suite.mode}-${width}-${name}`.includes(ONLY));
    if (!shots.length) continue;
    const viewport = { width, height: VIEWPORTS[width] };
    // One page at a time: two software-rendered WebGL pages running together compete for the CPU,
    // and GSAP's lag smoothing then slows whichever page is behind, which skews the comparison.
    const capture = async (url, label) => {
      const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: suite.reduced ? "reduce" : "no-preference" });
      const page = await ctx.newPage();
      const where = `${label} ${suite.page}/${suite.mode} @${width}`;
      page.on("pageerror", (e) => errors.push(`${where}: ${e.message}`));
      page.on("console", (m) => { if (m.type() === "error") errors.push(`${where}: console: ${m.text()}`); });
      page.on("response", (r) => { if (r.status() >= 400) errors.push(`${where}: HTTP ${r.status()} ${r.url()}`); });
      await page.goto(url, { waitUntil: "load" });
      await ready(page, suite);
      const out = [];
      for (const [, action] of shots) {
        await step(page, action);
        await sleep(suite.page === "home" ? 1900 : 1700);
        out.push(await page.screenshot());
      }
      await ctx.close();
      return out;
    };
    const origShots = await capture(pathToFileURL(path.join(ORIGINAL, suite.original)).href + suite.query, "original");
    const portShots = await capture(APP + suite.port + suite.query, "port");
    for (const [k, [name]] of shots.entries()) {
      const sa = origShots[k], sb = portShots[k];
      const ia = PNG.sync.read(sa), ib = PNG.sync.read(sb);
      const diff = new PNG({ width: ia.width, height: ia.height });
      const n = pixelmatch(ia.data, ib.data, diff.data, ia.width, ia.height, { threshold: 0.1 });
      const ratio = n / (ia.width * ia.height);
      const id = `${suite.page}-${suite.mode}-${width}-${name}`;
      if (ratio > 0) {
        fs.writeFileSync(path.join(OUT, `${id}.original.png`), sa);
        fs.writeFileSync(path.join(OUT, `${id}.port.png`), sb);
        fs.writeFileSync(path.join(OUT, `${id}.diff.png`), PNG.sync.write(diff));
      }
      rows.push({ id, ratio, pass: ratio <= FAIL_RATIO });
      console.log(`${ratio <= FAIL_RATIO ? "ok  " : "FAIL"} ${id}  ${(ratio * 100).toFixed(3)}%`);
    }
  }
}
await browser.close();

const failed = rows.filter((r) => !r.pass);
const md = [
  "# Visual parity report",
  "",
  `Original: ${ORIGINAL}  `,
  `Port: ${APP}  `,
  `Shots: ${rows.length}, failing (> ${FAIL_RATIO * 100} % pixels differ): ${failed.length}`,
  "",
  "| Shot | Pixels different | Result |",
  "|---|---|---|",
  ...rows.map((r) => `| ${r.id} | ${(r.ratio * 100).toFixed(3)} % | ${r.pass ? "ok" : "**FAIL**"} |`),
  "",
  "## Console / page errors",
  errors.length ? errors.map((e) => `- ${e}`).join("\n") : "None.",
].join("\n");
const reportFile = path.join(OUT, ONLY ? `report-only-${ONLY.replace(/[^\w-]/g, "_")}.md` : "report.md");
fs.writeFileSync(reportFile, md);
console.log(`\n${rows.length - failed.length}/${rows.length} shots within ${FAIL_RATIO * 100} %. Errors: ${errors.length}. Report: ${reportFile}`);
if (errors.length) console.log(errors.slice(0, 20).join("\n"));
process.exitCode = failed.length || errors.length ? 1 : 0;
