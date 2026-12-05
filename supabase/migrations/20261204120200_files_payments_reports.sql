-- Brandlix management portal, part 3: design files and approvals, freelancer payments,
-- team notes and daily work reports (Management brief 3.6–3.9).

-- ---------------------------------------------------------------------------
-- Files & approvals (3.6)
-- A file asset is one deliverable (e.g. "Primary logo"); each upload is a new version.
-- The binary lives in the private `project-files` storage bucket; rows keep the metadata.
-- ---------------------------------------------------------------------------
create type public.file_kind as enum ('reference', 'draft', 'final');
create type public.approval_status as enum ('pending_review', 'approved', 'revision_required');

create table public.file_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  kind public.file_kind not null default 'draft',
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index file_assets_project_idx on public.file_assets (project_id);
create index file_assets_task_idx on public.file_assets (task_id);

create table public.file_versions (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.file_assets (id) on delete cascade,
  version integer not null default 0, -- numbered by the trigger below: 1, 2, 3 …
  storage_path text not null unique,
  original_name text not null check (char_length(original_name) between 1 and 255),
  mime_type text,
  size_bytes bigint not null check (size_bytes >= 0),
  preview_path text,
  uploaded_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (asset_id, version)
);

create or replace function public.file_versions_number() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.file_assets where id = new.asset_id for update; -- one numbering at a time per asset
  select coalesce(max(v.version), 0) + 1 into new.version
  from public.file_versions v where v.asset_id = new.asset_id;
  return new;
end $$;

create trigger file_versions_number before insert on public.file_versions
  for each row execute function public.file_versions_number();

-- Append-only review history. A version with no event is "pending review".
create table public.approval_events (
  id bigint generated always as identity primary key,
  file_version_id uuid not null references public.file_versions (id) on delete cascade,
  status public.approval_status not null,
  feedback text,
  reviewer_id uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint revision_needs_feedback check (status <> 'revision_required' or nullif(btrim(feedback), '') is not null)
);
create index approval_events_version_idx on public.approval_events (file_version_id, id desc);

create view public.file_version_status with (security_invoker = on) as
select v.*,
       coalesce(e.status, 'pending_review'::public.approval_status) as approval_status,
       e.feedback as last_feedback,
       e.created_at as reviewed_at
from public.file_versions v
left join lateral (
  select ae.status, ae.feedback, ae.created_at
  from public.approval_events ae
  where ae.file_version_id = v.id
  order by ae.id desc
  limit 1
) e on true;

-- ---------------------------------------------------------------------------
-- Freelancer payments (3.7): tracking only, no gateway.
-- A work entry is the agreed work (rate × quantity = gross). Payouts (advance, partial, final)
-- are recorded against it. Balances and statuses are computed, never stored, so they always
-- match the underlying records.
-- ---------------------------------------------------------------------------
create type public.payment_method as enum ('upi', 'bank_transfer', 'cash', 'cheque', 'card', 'other');
create type public.payment_status as enum ('pending', 'partially_paid', 'paid');

create table public.work_entries (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff (id) on delete restrict,
  project_id uuid references public.projects (id) on delete set null,
  description text not null check (char_length(description) between 1 and 300),
  rate_type public.rate_type not null,
  rate_paise bigint not null check (rate_paise >= 0),
  quantity numeric(10, 2) not null default 1 check (quantity > 0),
  gross_paise bigint generated always as (round(rate_paise * quantity)::bigint) stored,
  work_date date not null default current_date,
  notes text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index work_entries_staff_idx on public.work_entries (staff_id, work_date desc);
create index work_entries_project_idx on public.work_entries (project_id);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  work_entry_id uuid not null references public.work_entries (id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  paid_on date not null default current_date,
  method public.payment_method not null default 'bank_transfer',
  reference text check (char_length(reference) <= 120), -- UTR / cheque no. / transaction id
  notes text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payouts_entry_idx on public.payouts (work_entry_id);
create index payouts_paid_on_idx on public.payouts (paid_on desc);

-- Guard against typing mistakes: payouts can never exceed the agreed work value.
create or replace function public.assert_entry_not_overpaid(entry_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  gross bigint;
  paid bigint;
begin
  select w.gross_paise into gross from public.work_entries w where w.id = entry_id for update;
  select coalesce(sum(p.amount_paise), 0) into paid from public.payouts p where p.work_entry_id = entry_id;
  if paid > gross then
    raise exception 'Payments (%) would exceed the agreed work value (%).', public.format_inr(paid), public.format_inr(gross)
      using errcode = 'check_violation';
  end if;
end $$;

create or replace function public.payouts_check_total() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform public.assert_entry_not_overpaid(new.work_entry_id);
  return null;
end $$;

create or replace function public.work_entries_check_total() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform public.assert_entry_not_overpaid(new.id);
  return null;
end $$;

-- AFTER triggers: the new row is already counted in the sums.
create constraint trigger payouts_within_value after insert or update on public.payouts
  deferrable initially immediate
  for each row execute function public.payouts_check_total();
create constraint trigger work_entries_cover_payouts after update on public.work_entries
  deferrable initially immediate
  for each row execute function public.work_entries_check_total();

create view public.work_entry_balances with (security_invoker = on) as
select e.id,
       e.staff_id,
       e.project_id,
       e.description,
       e.rate_type,
       e.rate_paise,
       e.quantity,
       e.work_date,
       e.gross_paise,
       coalesce(p.paid, 0)::bigint as paid_paise,
       (e.gross_paise - coalesce(p.paid, 0))::bigint as balance_paise,
       case
         when e.gross_paise - coalesce(p.paid, 0) <= 0 then 'paid'
         when coalesce(p.paid, 0) = 0 then 'pending'
         else 'partially_paid'
       end::public.payment_status as payment_status,
       p.last_paid_on
from public.work_entries e
left join (
  select work_entry_id, sum(amount_paise) as paid, max(paid_on) as last_paid_on
  from public.payouts group by work_entry_id
) p on p.work_entry_id = e.id;

create view public.staff_payment_summary with (security_invoker = on) as
select s.id as staff_id,
       s.full_name,
       s.work_type,
       s.status,
       coalesce(sum(b.gross_paise), 0)::bigint as gross_paise,
       coalesce(sum(b.paid_paise), 0)::bigint as paid_paise,
       coalesce(sum(b.balance_paise), 0)::bigint as balance_paise
from public.staff s
left join public.work_entry_balances b on b.staff_id = s.id
group by s.id, s.full_name, s.work_type, s.status;

-- ---------------------------------------------------------------------------
-- Team communication (3.8): admin-managed log in version 1.
-- author_id points at a profile, so freelancers can post here once their portal exists.
-- ---------------------------------------------------------------------------
create type public.message_kind as enum ('note', 'announcement', 'comment');

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  kind public.message_kind not null default 'note',
  project_id uuid references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  pinned boolean not null default false,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint comments_belong_to_tasks check (kind <> 'comment' or task_id is not null)
);
create index messages_project_idx on public.messages (project_id, created_at desc);
create index messages_task_idx on public.messages (task_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Daily work reports (3.9)
-- ---------------------------------------------------------------------------
create table public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  report_date date not null default current_date,
  staff_id uuid not null references public.staff (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  completed_work text not null check (char_length(completed_work) between 1 and 5000),
  hours numeric(4, 2) check (hours >= 0 and hours <= 24),
  pending_work text,
  notes text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index daily_reports_date_idx on public.daily_reports (report_date desc, staff_id);
