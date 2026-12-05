# Launch checklist (Phase 8)

Work through this list in order when the site goes live. Detailed Supabase and hosting steps are in
[SETUP.md §2](SETUP.md#2-going-live). Tick each item only after you have checked it on the live URL.

## 1. Before deploying: owner decisions
- [ ] Studio and Contact pages approved by the owner (README "Still open", C1).
- [ ] Real contact email in `src/config/site.ts` (now the placeholder `hello@brandlix.example`).
- [ ] Phone, WhatsApp, address, hours and socials filled in only if confirmed. Empty fields stay hidden.
- [ ] Final domain chosen, e.g. `https://www.brandlix.in`. Decide between `www` and the bare domain and redirect the other one to it.
- [ ] Phase 6 pages (Services, Work, Store): launch without them, or wait for them. If they ship, add them
      to `PUBLIC_ROUTES` in `src/app/(site)/_seo/site-url.ts` so they appear in the sitemap.

## 2. Local checks on the release commit
- [ ] `npm run lint`, `npm run type-check` and `npm run build` pass.
- [ ] `npm run parity` and `npm run smoke` both pass. Run them on a build **without Supabase**: the tests
      compare against the approved HTML, which only matches the offline Contact brief. With the Supabase
      keys set, the brief's last step says "Send brief" and the review-step shots and the brief check fail.
      Empty variables in the shell override `.env.local`, so nothing needs to be edited:
      ```bash
      export NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY= SUPABASE_SECRET_KEY=
      npm run build && npx next start --port 3200      # in a second terminal (same exports) for the tests:
      APP_URL=http://localhost:3200 npm run parity
      APP_URL=http://localhost:3200 npm run smoke
      ```
      Rebuild normally (without the exports) afterwards to get the online brief back.
- [ ] Known smoke result on Windows with headless Chrome: 49/50. "driver notes are environmental" fails
      on this machine with or without the SEO changes (software-WebGL driver warnings). Every other check must pass.
- [ ] `npm run db:test` passes (database tests).

## 3. Supabase (production project)
- [ ] Project created in **Mumbai (ap-south-1)**. Schema pushed with `npx supabase db push` (never the demo seed).
- [ ] Public sign-up **off**. Site URL and the `/admin/auth/confirm` redirect URL set to the final domain.
- [ ] Reset-password email template from `supabase/templates/recovery.html`.
- [ ] Custom SMTP set up (the built-in sender is for testing only).
- [ ] First admin created with `npm run admin:create`. Temporary password changed in Settings.

## 4. Vercel
- [ ] Repository imported. Framework: Next.js. Node 20.9+ or 22.
- [ ] Environment variables set for **Production** (see `.env.example`):
  - `NEXT_PUBLIC_SITE_URL` = the final domain, with `https://` and no trailing slash.
    **This setting controls indexing.** If it is empty or points to localhost, every page is `noindex` and `robots.txt` blocks everything.
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - `SUPABASE_SECRET_KEY`: **never** prefixed with `NEXT_PUBLIC_`.
  - `INQUIRY_IP_SALT`: a new random string for production.
  - Optional: `RESEND_API_KEY`, `EMAIL_FROM`, `INQUIRY_NOTIFY_TO`.
- [ ] Preview deployments: leave `NEXT_PUBLIC_SITE_URL` unset or point it at the preview. Previews are `noindex` automatically (`VERCEL_ENV` is not `production`).
- [ ] Custom domain added, DNS records set, HTTPS certificate active, `www` and the bare domain redirect to one canonical host.

## 5. After deploying: check on the live URL
- [ ] `/`, `/studio`, `/contact` load with no console errors. Check on a real phone and a laptop (real-device performance has never been measured).
- [ ] `/robots.txt` allows `/`, disallows `/admin` and points to `https://<domain>/sitemap.xml`.
- [ ] `/sitemap.xml` lists the public pages with the live domain, not localhost.
- [ ] View source of each page: `<link rel="canonical">` and `og:url` use the live domain, and `<meta name="robots">` is `index, follow`.
- [ ] `/admin/login` shows `noindex, nofollow`.
- [ ] Share preview: paste each URL into the LinkedIn Post Inspector, the Facebook Sharing Debugger and a WhatsApp chat, and check that the 1200×630 image and the title appear.
- [ ] Contact brief: send a test brief. It appears in `/admin/inquiries` (and arrives by email if Resend is set up).
- [ ] Admin: sign in, sign out, password reset email arrives.

## 6. Search engines
- [ ] Google Search Console: verify the domain (DNS TXT record), submit `sitemap.xml`, request indexing of `/`.
- [ ] Bing Webmaster Tools: import from Search Console.

## 7. After launch
- [ ] Database backups set up (SETUP.md §3). Storage files need a separate copy.
- [ ] Uptime check on `/` (any free monitor).
- [ ] Every new public page gets `pageMetadata({ title, description, path })`, its own `opengraph-image.png` (+ `.alt.txt`), and an entry in `PUBLIC_ROUTES`.

## What is already done (SEO)
| Item | Where |
|---|---|
| Title, description, canonical, Open Graph, Twitter card per page | `pageMetadata()` in `src/app/(site)/_seo/page-metadata.ts` |
| `metadataBase` and site-wide index/noindex switch | `src/app/(site)/layout.tsx`, `_seo/site-url.ts` |
| `sitemap.xml` | `src/app/(site)/sitemap.ts` |
| `robots.txt` | `src/app/robots.ts` |
| Admin noindex | `src/app/(admin)/layout.tsx` (already present) |
| Open Graph image 1200×630, brand fonts and colours | `opengraph-image.png` in `(site)/`, `studio/`, `contact/` |
