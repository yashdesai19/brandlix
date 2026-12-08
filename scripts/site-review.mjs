/**
 * Public website review: screenshots of every page at four sizes, console errors, every link's status,
 * SEO tags, the share image, the 404 page, contact details and leftovers of the old brand.
 *   npm start   then   node scripts/site-review.mjs [baseUrl]      Output: audit/site/
 */
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3100").replace(/\/$/, "");
const OUT = "audit/site";
mkdirSync(OUT, { recursive: true });
const SIZES = [[1440, 900], [1536, 730], [768, 1024], [390, 844]];
const PAGES = [["home", "/?snap=1"], ["studio", "/studio"], ["contact", "/contact"], ["404", "/this-page-does-not-exist"]];
const report = { base: BASE, pages: {}, links: {}, problems: [] };
const problem = (where, what) => { report.problems.push(`${where}: ${what}`); console.log(`ISSUE  ${where}: ${what}`); };

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (const [name, path] of PAGES) {
    for (const [w, h] of SIZES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      const errs = [];
      const bad = [];
      p.on("pageerror", (e) => errs.push(e.message));
      p.on("console", (m) => { if (m.type() === "error" && !/GL Driver|ReadPixels/.test(m.text())) errs.push(m.text()); });
      p.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("does-not-exist")) bad.push(`${r.status()} ${r.url()}`); });
      const res = await p.goto(BASE + path, { waitUntil: "load" });
      await p.waitForTimeout(name === "home" ? 4000 : 1500);
      // scroll through to trigger reveals, then back to top
      await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); });
      await p.waitForTimeout(600);
      await p.screenshot({ path: `${OUT}/${name}-${w}.png` });
      await p.screenshot({ path: `${OUT}/${name}-${w}-full.png`, fullPage: true });
      const info = await p.evaluate(() => {
        const meta = (n) => document.querySelector(`meta[name="${n}"],meta[property="${n}"]`)?.getAttribute("content") ?? null;
        const text = document.body.innerText;
        return {
          title: document.title, description: meta("description"), ogTitle: meta("og:title"), ogImage: meta("og:image"),
          ogUrl: meta("og:url"), twitter: meta("twitter:card"), robots: meta("robots"),
          canonical: document.querySelector("link[rel=canonical]")?.href ?? null,
          h1: [...document.querySelectorAll("h1")].map((x) => x.innerText.trim()),
          overflow: document.documentElement.scrollWidth - innerWidth,
          imgsNoAlt: [...document.querySelectorAll("img:not([alt])")].length,
          brokenImgs: [...document.querySelectorAll("img")].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src.slice(0, 80)),
          links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
          emails: [...new Set(text.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [])],
          phones: [...new Set(text.match(/\+91[\d\s-]{8,}/g) ?? [])],
          leftovers: ["hello@brandlix.example", "lorem", "ipsum", "TODO", "(demo)", "undefined", "NaN", "[object"].filter((s) => text.toLowerCase().includes(s.toLowerCase())),
          yellow: [...document.querySelectorAll("*")].filter((el) => { const c = getComputedStyle(el); return [c.color, c.backgroundColor, c.borderColor].some((v) => v.includes("255, 198, 41")); }).length,
        };
      });
      report.pages[`${name}-${w}`] = { status: res?.status(), ...info, errors: errs, failedRequests: bad };
      const where = `${name} @${w}`;
      if (name !== "404" && res?.status() !== 200) problem(where, `status ${res?.status()}`);
      if (name === "404" && res?.status() !== 404) problem(where, `404 page returns ${res?.status()}`);
      if (info.overflow > 0) problem(where, `horizontal overflow ${info.overflow}px`);
      if (errs.length) problem(where, `console: ${errs.slice(0, 2).join(" | ")}`);
      if (bad.length) problem(where, `failed requests: ${bad.slice(0, 3).join(" | ")}`);
      if (info.brokenImgs.length) problem(where, `broken images: ${info.brokenImgs.join(", ")}`);
      if (info.imgsNoAlt) problem(where, `${info.imgsNoAlt} images without alt`);
      if (info.leftovers.length) problem(where, `leftover text: ${info.leftovers.join(", ")}`);
      if (info.yellow) problem(where, `${info.yellow} elements still use the old yellow #ffc629`);
      if (w === 1440) {
        if (name !== "404" && !info.description) problem(where, "no meta description");
        if (name !== "404" && !info.ogImage) problem(where, "no og:image");
        if (info.h1.length !== 1 && name !== "404") problem(where, `${info.h1.length} h1 elements`);
        for (const href of info.links) report.links[href] ??= `${name}`;
      }
      await ctx.close();
    }
  }
  // every distinct link: internal ones must load, mailto/tel/wa must be well-formed
  const ctx = await browser.newContext();
  for (const href of Object.keys(report.links)) {
    if (href.startsWith("#")) continue;
    if (href.startsWith("mailto:")) { if (!/^mailto:brandlix55@gmail\.com/.test(href)) problem("link", `mailto to ${href.slice(0, 60)}`); continue; }
    if (href.startsWith("tel:")) { if (href.replace(/\D/g, "") !== "918780327059") problem("link", `tel ${href}`); continue; }
    if (/wa\.me|whatsapp/.test(href)) { if (!href.includes("918780327059")) problem("link", `whatsapp ${href}`); continue; }
    const url = href.startsWith("http") ? href : BASE + href;
    if (!url.startsWith(BASE)) { report.links[href] = "external (not fetched)"; continue; }
    const r = await ctx.request.get(url, { maxRedirects: 3 }).catch((e) => ({ status: () => `ERR ${e.message}` }));
    report.links[href] = r.status();
    if (r.status() !== 200) problem("link", `${href} -> ${r.status()}`);
  }
  for (const path of ["/robots.txt", "/sitemap.xml", "/icon.svg", "/opengraph-image.png", "/studio/opengraph-image.png", "/contact/opengraph-image.png", "/favicon.ico"]) {
    const r = await ctx.request.get(BASE + path, { maxRedirects: 0 });
    report.links[path] = r.status();
    if (r.status() !== 200 && path !== "/favicon.ico") problem("asset", `${path} -> ${r.status()}`);
    if (path === "/favicon.ico" && r.status() >= 500) problem("asset", `/favicon.ico -> ${r.status()}`);
  }
  const robots = await (await ctx.request.get(BASE + "/robots.txt")).text();
  const sitemap = await (await ctx.request.get(BASE + "/sitemap.xml")).text();
  report.robots = robots; report.sitemap = sitemap;
  await ctx.close();
} finally {
  await browser.close();
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(`\n${report.problems.length} issues. Report: ${OUT}/report.json`);
