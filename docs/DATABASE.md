# Database

PostgreSQL on Supabase. The schema lives in `supabase/migrations/` (apply in filename order), tests in
`supabase/tests/` (`database.test.sql`, `phase3.test.sql`; `npm run db:test`). TypeScript types are generated into
`src/lib/supabase/database.types.ts` (`npm run db:types`).

## Conventions
- **Money is stored in paise** (integer `*_paise` columns): ₹1,50,000 = `15000000`. No floating point.
- **Calendar dates are `date`** (deadlines, report days), so they never shift a day between IST and UTC.
  Moments are `timestamptz`; the app shows them in Asia/Kolkata.
- Every table has `created_at`; editable tables have `updated_at` (kept current by a trigger).
- Totals, balances and statuses that can be calculated are **views**, never stored copies, so the
  dashboard always matches the underlying records.

## Tables (Management brief §6)

| Brief name | Table | Notes |
|---|---|---|
| admin_users | `profiles` | One per sign-in account. `role` = `admin` (v1), `freelancer`/`client` reserved for later portals. `NULL` role = no access |
| staff | `staff` | Staff and freelancers: skills, work type, rate type, agreed rate, status. `user_id` reserved for the freelancer portal |
| clients | `clients` | |
| projects | `projects`, `project_assignees` | `code` is the readable Project ID (`BLX-26-0007`), set automatically. `completed_at` set when status becomes completed. Adding or removing an assignee is logged on the project |
| tasks | `tasks`, `task_assignees` | `revision_count` goes up each time status changes to *revision required*. `position` orders Kanban cards (renumbered 1024, 2048, … when a card is dropped; a position-only change is not logged). Assignee changes are logged on the task |
| meetings | `meetings`, `meeting_participants` | A participant is a staff member, a client or a guest (exactly one) |
| files | `file_assets`, `file_versions` | An asset is one deliverable; each upload is a version (numbered 1, 2, 3 … automatically). Binaries go in the private `project-files` bucket |
| approvals | `approval_events` | Append-only review history. Latest event = current status (view `file_version_status`). A revision request must include feedback |
| payments | `work_entries`, `payouts` | A work entry is agreed work (rate × quantity = gross). Payouts (advance, partial, final) are recorded against it and can never exceed it. Views: `work_entry_balances` (paid, balance, Pending / Partially paid / Paid), `staff_payment_summary` |
| messages | `messages` | Notes, announcements, task comments. `author_id` → profile, ready for freelancer chat |
| daily_reports | `daily_reports` | |
| activity_logs | `activity_logs` | Written only by triggers on create/edit/delete/status change, assignment, file upload, approval and payment. Read-only, cannot be deleted |
| (website) | `inquiries` | Briefs from the Contact page. Written only by the server after validation, spam checks and rate limiting. Stores a salted hash of the sender's IP, never the IP |

## Access rules
- **Row-level security is on for every table.** Every policy uses `public.is_admin()`: the signed-in
  user has an active profile with role `admin`.
- **Visitors (`anon`) have no privileges on any table.** Future public website content tables (services,
  portfolio, FAQ, products) must grant `anon` SELECT explicitly.
- A signed-in account can change only its own display name, never its role.
- `activity_logs` is read-only; `approval_events` cannot be edited or deleted.
- Storage: the `project-files` bucket is private; only admins can read or write it. Files are shared
  only through time-limited signed URLs.
  Design files are stored as `projects/<project id>/<file id>/<random>.<ext>` (the original name is kept in
  `file_versions`). The browser uploads straight to the bucket with a one-time signed upload URL created by a
  Server Action; the server then checks the stored object (size, type) before recording the version.
  Downloads go through `/admin/files/download/<version id>`, which issues a 60-second signed link.
  Staff profile images live there too, under `staff/<id>/` (resized to 320 px WebP in the browser, 512 KB max
  on the server) and are shown through 1-hour signed URLs.
- Performance reports are computed from the tables and views on each request; no totals are stored.
- The server's secret key (bypasses RLS) is used only to store Contact briefs and by `scripts/create-admin.mjs`.

## Changing the schema
1. Add a new file in `supabase/migrations/` (never edit one that is already applied in production).
2. `npm run db:reset` locally, then `npm run db:test` and `npm run db:types`.
3. `npx supabase db push` to production.
