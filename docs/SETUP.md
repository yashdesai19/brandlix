# Setup: local development and going live

The app has two parts in one Next.js project:

- **Public website**: `/`, `/studio`, `/contact` (static pages, no login).
- **Admin portal**: `/admin/*` (Supabase sign-in, admin accounts only).

Everything the portal stores lives in Supabase (Postgres database, Auth and file Storage).

---

## 1. Local development

Needs Node.js 20.9+, Docker Desktop (running) and Google Chrome (for the test scripts).

```bash
npm install
npm run db:start          # starts Supabase in Docker (first run downloads images)
npm run db:reset          # applies supabase/migrations and loads demo data (supabase/seed.sql)
```

Create `.env.local` from `.env.example`. Use the values printed by `npx supabase status`:

| .env.local | from `supabase status` |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | API URL (`http://127.0.0.1:54321`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `SUPABASE_SECRET_KEY` | Secret key |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3100` |
| `INQUIRY_IP_SALT` | any long random string |

Then create your admin account and start the app:

```bash
npm run admin:create -- --email you@example.com --name "Your Name"   # prints a temporary password
npm run dev                                                           # http://localhost:3100/admin
```

Local emails (password resets) do not leave your machine. Read them at **http://127.0.0.1:54324**.

Useful commands:

| Command | What it does |
|---|---|
| `npm run db:test` | Database tests (access rules and business rules), 31 checks |
| `npm run db:types` | Regenerate `src/lib/supabase/database.types.ts` after changing the schema |
| `npm run e2e:admin` | Full admin flow in a real browser (needs `npm run build && npm start`). Local database only |
| `npm run parity` / `npm run smoke` | Check the public pages still match the approved HTML |
| `npm run db:stop` | Stop the Docker containers |

> **The public pages and the Contact form without Supabase:** if the Supabase variables are empty, the
> site still builds. Contact then works exactly like the approved HTML (opens the visitor's email
> app), and `/admin` shows a "not connected yet" screen.

---

## 2. Going live

### 2.1 Supabase project
1. Create a project at supabase.com. Choose the **Mumbai (ap-south-1)** region for Indian visitors.
2. Link it and push the schema:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase db push            # applies supabase/migrations (NOT the demo seed)
   ```
3. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up".
   Admins are created only with `npm run admin:create` (see 2.3).
4. **Authentication → URL Configuration**: Site URL = your domain, e.g. `https://www.example.com`.
   Add `https://www.example.com/admin/auth/confirm` to the redirect URLs.
5. **Authentication → Email Templates → Reset Password**: paste `supabase/templates/recovery.html`
   (its link goes to `/admin/auth/confirm`). The default template also works.
6. **Authentication → SMTP**: set up a real email sender (e.g. Resend SMTP). Supabase's built-in
   sender is for testing only and is heavily rate-limited, so password reset emails would fail.
7. Optional, recommended: **Authentication → Sessions**: an inactivity timeout (e.g. 8 hours) for the admin.

### 2.2 Hosting (Vercel recommended)
Import the repository and set the environment variables from `.env.example`, with production values.
`SUPABASE_SECRET_KEY` must **never** be prefixed with `NEXT_PUBLIC_`.
Set them **before the first build**: `NEXT_PUBLIC_*` values are built into the app, and the admin's
Content-Security-Policy allows exactly that Supabase URL for uploads and image previews. Changing the
Supabase project later means a new build.

### 2.3 First admin
On your own computer, with the **production** URL and secret key in the environment:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co SUPABASE_SECRET_KEY=sb_secret_... \
  npm run admin:create -- --email owner@your-domain.com --name "Owner Name"
```

Sign in at `/admin/login` with the printed temporary password and change it in **Settings**.
Remove someone's access with `npm run admin:create -- --email them@… --revoke`.

### 2.4 Email notifications for new briefs (optional)
Create a Resend account, verify your domain, then set `RESEND_API_KEY`, `EMAIL_FROM`
(e.g. `Brandlix <studio@your-domain.com>`) and `INQUIRY_NOTIFY_TO` (who receives briefs).
Without them, briefs are still stored and shown in `/admin/inquiries`.

---

## 3. Backups

- **Database:** Supabase's paid plans take daily backups (point-in-time recovery is an add-on).
  On the free plan, export regularly: `npx supabase db dump -f backup.sql` (schema) and
  `npx supabase db dump --data-only -f data.sql`.
- **Files:** Supabase database backups do **not** include Storage files (the `project-files`
  bucket: design files and staff photos). Copy the bucket to another store on a schedule (Supabase
  Storage is S3-compatible, so `rclone` works).

## 4. Limits to confirm with the owner
- Upload size: the `project-files` bucket allows **50 MB per file** (the free plan's maximum).
  Large PSD/AI files need a paid plan. Then raise both limits together: the bucket, in a **new**
  migration (`update storage.buckets set file_size_limit = … where id = 'project-files';`, never by
  editing an applied one), and `MAX_FILE_BYTES` in `src/lib/admin/file-types.ts` (the form and the
  server check it too).
- Storage and backup retention budget.

## 5. Go-live checklist
1. Supabase project created (Mumbai), `npx supabase db push` done, public sign-up off, Site URL and
   the `/admin/auth/confirm` redirect URL set, SMTP configured (section 2.1).
2. Hosting environment variables set **before** the first build (section 2.2); the site builds.
3. First admin created with `npm run admin:create`; temporary password changed in **Settings**.
4. On the live site, signed in as the admin:
   - each sidebar module opens; add a test client, project and task, then delete them;
   - upload a small PNG to a project, approve it, download it, then delete the test project's file;
   - "Forgot password" sends an email that works once;
   - `curl -I https://YOUR-DOMAIN/admin/login` shows `content-security-policy` and `x-frame-options: DENY`.
5. Contact page: send a test brief and find it in **Inquiries** (and in your inbox, if 2.4 is set up).
6. Backups scheduled for the database **and** the `project-files` bucket (section 3).
7. Check on a real phone and laptop (the automated checks run in headless Chrome only).
