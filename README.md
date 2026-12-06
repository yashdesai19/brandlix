# Brandlix app

The Brandlix website and its admin portal, in one **Next.js 16 + React 19 + TypeScript** app with
**Supabase** (Postgres, Auth, Storage).

- **Phase 1 (public site):** the approved pages (Home, Studio, Contact) ported from the self-contained HTML
  files in `../Brandlix-Master/01-APPROVED-WEBSITE/`. A port, not a redesign: `scripts/parity.mjs` checks
  them pixel by pixel against the originals.
- **Phase 2 (backend foundation):** the full management database (all tables of the Management brief,
  with row-level security and an audit trail), admin sign-in, the `/admin` portal shell, a dashboard,
  and website inquiries: Contact briefs are now stored (and optionally emailed) instead of relying only on
  the visitor's email app. Setup: **[docs/SETUP.md](docs/SETUP.md)**. Database: **[docs/DATABASE.md](docs/DATABASE.md)**.
- **Phase 3 (people and work):** Staff & Freelancers, Clients, Projects (with a detail page showing tasks,
  files, approvals, meetings, payments and history) and Tasks (list and Kanban), per Management brief §3.1–3.4.
- **Phase 4 (the rest of the portal):** Meetings & calendar, Files & approvals, Freelancer payments, Team
  communication, Daily work reports and Performance reports, per brief §3.5–3.10. Every sidebar module is live.

The original folders (`Brandlix-Master/01`–`06`) are reference material and are never edited.

## Run it

Requires Node.js 20.9+ (tested on 22) and, for the test scripts, Google Chrome.

```bash
npm install
npm run dev          # http://localhost:3100  (3000 was already taken on the dev machine)
npm run build        # production build (also type-checks)
npm start            # serve the production build on :3100
npm run lint
npm run type-check
```

## Change the contact details

Everything lives in **`src/config/site.ts`** (it replaces the three separate `BRANDLIX_CONFIG` blocks of
the HTML files). `email` is still the placeholder `hello@brandlix.example`. `phone`, `whatsapp`, `address`,
`hours` and the social links are empty on purpose. Empty fields stay hidden. Fill them only with
details the owner has confirmed.

## Structure

```
src/
  app/
    (site)/            public website root layout + /, /studio, /contact (contact/actions.ts stores briefs)
    (admin)/           admin root layout (Tailwind) + /admin: login, forgot/reset password, auth routes,
                       (portal)/dashboard, inquiries (+ [id], export), settings,
                       staff, clients, projects (each: list, new, [id], [id]/edit), tasks (list/Kanban, new, [id])
    global-not-found.tsx, icon.svg
  proxy.ts             refreshes the admin session; signed-out visitors go to /admin/login
  config/site.ts       contact details (single source of truth)
  data/home.ts         concept brands, services, process steps (typed, from brands.js)
  components/
    shell/             SiteNav (+ mobile menu), PageTransition, ShellEffects, SiteFooter + CtaBand, CopyEmailButton
    home/              HomeContent (6 chapters + homepage footer), HomeExperience (starts the engine), artwork.ts
    studio/artwork.ts  studio desk still life (SVG)
    contact/           ProjectBrief: the guided 4-step brief
  lib/
    three/             art.ts (canvas painters), objects.ts (3D props), director.ts (scroll-anchored
                       renderer + fallback watchdog), choreography/home.ts (poses per chapter)
    home/              init.ts (boot + destroy), dom-motion.ts (GSAP), flags.ts, fallback-scenes.ts (2D SVG)
    supabase/          server.ts (acts as the signed-in user), service.ts (secret key, server-only),
                       proxy.ts, env.ts, database.types.ts (generated)
    admin/             auth.ts (requireAdmin: every admin page and action), paths.ts, inquiries.ts, password.ts,
                       forms.ts (form state, zod helpers, ₹ ↔ paise), staff.ts, clients.ts, projects.ts, tasks.ts
    inquiry.ts, email.ts   brief validation, spam checks, rate limit, storage, Resend notification
    scroll.ts, toast.ts, transition.ts, format.ts (₹ and IST)
  components/admin/    ui.tsx (buttons, fields, cards, badges), Sidebar, AuthShell, SubmitButton, status.ts (labels and
                       colours for every status), common.tsx (filters, tables, pagination, avatars, activity, delete),
                       form.tsx (form errors, keep typed values after a failed submit, people picker)
  styles/              page CSS ported verbatim from the approved sources, plus the @font-face files
supabase/              migrations/ (schema, RLS, triggers, storage), tests/ (pgTAP), seed.sql (local demo
                       data), templates/recovery.html, config.jsonc (local stack)
public/fonts/          the same five variable fonts embedded in the approved pages (byte-identical)
scripts/               parity.mjs, smoke.mjs (public site); admin-e2e.mjs (admin flow); create-admin.mjs
docs/                  SETUP.md (local + going live + backups), DATABASE.md
```

### Admin security in one paragraph
Public sign-up is off; admins are created with `npm run admin:create`. A new account has no role and no
access. `proxy.ts` only redirects signed-out visitors (convenience). Every admin page and Server Action calls
`requireAdmin()`, which verifies the session with Supabase Auth and checks the `admin` role. Underneath, row-level
security on every table allows rows only to active admins, and visitors (`anon`) have no table privileges at
all. The secret key is used only on the server, to store Contact briefs. Admin responses carry a
Content-Security-Policy with a fresh nonce per request (`src/proxy.ts`: only the app's own scripts run), and
`X-Frame-Options`, `nosniff`, `Referrer-Policy` and `Permissions-Policy` (`next.config.ts`). Private files are
only ever handed out as signed links that expire (60 seconds for downloads).

### How it stays faithful
- **CSS and artwork are copied, not retyped.** `src/styles/*.css` and the large SVG illustrations were
  extracted by script from the approved sources.
- **The 3D engine is a port of `main.js`**, split so Services and Store can reuse it: `objects.ts` builds
  the props, `choreography/home.ts` says where each sits per chapter, `director.ts` runs it. Same three.js
  (r187), GSAP (3.15.1) and Lenis (1.3.27) versions as the approved bundle.
- **Pages link with plain `<a>` (full page loads)**, like the HTML site. Each page loads only its own
  approved stylesheet (they reuse class names such as `.hero` and `.h2` with different rules), and the ink
  transition is designed to span page loads. The ESLint rule that prefers `<Link>` is switched off for this reason.
- Fonts use plain `@font-face` with the original family names, not `next/font`: the canvas textures and
  SVG artwork refer to those exact names.

### Homepage switches (kept from the approved build)
`?3d=0` 2D fallback · `?3d=1` force 3D (no automatic fallback) · `?lenis=0` native scroll · `?snap=1` no easing (screenshots).

## Verify

With the production server running (`npm run build && npm start`):

```bash
npm run parity            # screenshots of original vs port at 1440/1024/768/390, pixel diff → parity-report/report.md
npm run parity -- --quick # 1440 and 390 only
npm run parity -- --only=studio   # any part of a shot id
npm run smoke             # behaviour checks (menu, transitions, brief, fallback, reduced motion …)
npm run e2e:admin         # the whole admin portal against the LOCAL Supabase stack (189 checks)
node scripts/security-probe.mjs   # RLS, storage, audit-log tampering, odd URLs, security headers
node scripts/ui-review.mjs 1536 730   # screenshots of every admin page at that size → ui-review/
```

`npm run smoke` works with or without Supabase: with it, the Contact brief stores briefs ("online" mode)
and the script checks the email-app link instead of the copy box.

Both use your installed Chrome. 3D runs on software WebGL (SwiftShader) there, which is slow but deterministic.
**Real-device performance has not been measured.** Check on a real phone and laptop.

**Last run (4 Dec 2026, Windows, Chrome headless):**
- Parity: 197 shots (homepage in 3D, 2D-fallback and reduced-motion modes, Studio, Contact including the
  brief's review step, at 1440/1024/768/390). All within 0.5 %: 158 pixel-identical, largest difference 0.34 %.
  The non-zero ones are capture timing: an entrance animation still moving (Studio desk type card,
  last items of the staggered brand-info reveal). No console errors.
- Smoke: 50/50 on the production build and 50/50 on `next dev` (React Strict Mode), with no console
  errors, warnings or hydration warnings.

## Fixes compared with the approved HTML

| | What was wrong | Fix |
|---|---|---|
| C3 | Homepage skip link pointed to `#main`, but `<main>` had `id="top"` | `<main id="main">` |
| C4 | `BRANDLIX_CONFIG` duplicated in three files | One `src/config/site.ts` |
| — | Homepage nav CSS used `var(--ease)` without defining it, so the menu, nav-hide and page transition had **no animation** on the homepage | `--ease` defined (same value as the other pages) |
| — | On the homepage, nav/menu links to `#work` / `#services` played the ink transition and then only changed the hash, leaving the panel **covering the page** | Same-page links now scroll (and close the menu) |
| — | After the first toast ("Email copied"), an ~8 px sliver of it stayed visible at the bottom of the screen | Hidden toast moves fully off-screen |
| — | Browser requested `/favicon.ico` (404) | `icon.svg` built from the approved "b" mark |
| — | WhatsApp link would have kept a `+` in `wa.me/+91…` | Digits only, as wa.me expects |

## Still open (owner decisions)
- **C1:** Studio and Contact have not been approved by the owner yet.
- **C2:** the nav has no "Process" link (as in the approved plan). Add it back?
- **C5:** the homepage keeps its own footer, which differs slightly from the shared one. Which one should be used everywhere?
- Real email, WhatsApp, phone, address, hours, socials, logo files: not provided yet.

- **Contact page change (Phase 2), needs owner review:** when Supabase is connected, the brief's last step
  says "Send brief" and stores it (showing a reference like `BX-3F9A2C1B`); "send it from your email app"
  stays as a fallback. Without Supabase the page is exactly the approved version.

## Phase 3 notes
- **Kanban:** native drag and drop (no extra library). Every card also has a "Move to" menu, so the board works
  with a keyboard or a touch screen. Dropping a card renumbers its column; only the column change is logged.
- **Deleting:** staff are deactivated, never deleted (their projects and payments stay). A client with projects,
  or a project with files or payment records, cannot be deleted.
- **Files on tasks and projects** are shown read-only; uploading and approving arrives with Files & Approvals.

## Phase 4 notes
- **Meetings:** agenda, week and month views; times are entered and shown in IST. Links (Google Meet etc.) are
  pasted, not generated.
- **Files:** the browser uploads straight to the private bucket with a signed upload URL made by a Server Action
  (Server Actions accept only 1 MB). The server checks the stored object before recording the version. Up to
  50 MB (the bucket limit; raise both on a paid plan); AI, PSD, CDR, PDF, PNG, JPG, ZIP. Downloads go through
  `/admin/files/download/[versionId]`, which hands out a 60-second signed link. Reviewed files can't be deleted.
- **Payments:** tracking only. Overpayment is refused by the database; balances are computed, never stored.
- **Reports:** charts are plain SVG/HTML (no chart library), colours checked for colour-blind readers, each with
  a table view. CSV exports: projects, workload, costs, payments ledger, inquiries.
- **Reports print:** "Print / Save as PDF" on Performance Reports prints just the report (A4, no sidebar or
  filters); use the browser's "Save as PDF" for a PDF.
- **`npm run e2e:admin`** covers every module (189 checks), on `next build` and on `next dev`.

## Next
Owner review of the portal, a hosted Supabase project (`npx supabase db push`), and the open items above.
