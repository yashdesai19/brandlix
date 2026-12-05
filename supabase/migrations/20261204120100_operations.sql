-- Brandlix management portal, part 2: people and operations.
-- Staff & freelancers, clients, projects, tasks, meetings (Management brief 3.1–3.5).
-- Money is stored in paise (integer). Dates without a time (deadlines) are `date`, so they never
-- shift by a day between IST and UTC.

create type public.work_type as enum ('full_time', 'freelance');
create type public.rate_type as enum ('per_design', 'per_project', 'hourly');
create type public.record_status as enum ('active', 'inactive');
create type public.project_category as enum ('logo_branding', 'social_media', 'brochure_catalogue', 'packaging', 'print', 'other');
create type public.project_status as enum ('new', 'in_progress', 'review', 'approved', 'on_hold', 'completed');
create type public.task_status as enum ('todo', 'in_progress', 'submitted', 'revision_required', 'completed');
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');

-- ---------------------------------------------------------------------------
-- Staff & freelancers (3.1)
-- ---------------------------------------------------------------------------
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 120),
  email text check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' and char_length(email) <= 254),
  phone text check (char_length(phone) <= 40),
  avatar_path text,
  skills text[] not null default '{}',
  work_type public.work_type not null,
  rate_type public.rate_type,
  agreed_rate_paise bigint check (agreed_rate_paise >= 0),
  joined_on date,
  status public.record_status not null default 'active',
  notes text,
  -- Reserved for the future freelancer portal: the account this person signs in with.
  user_id uuid unique references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index staff_status_idx on public.staff (status, work_type);
create index staff_skills_idx on public.staff using gin (skills);
create index staff_name_trgm_idx on public.staff using gin (full_name extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Clients (3.2)
-- ---------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  company_name text not null check (char_length(company_name) between 1 and 160),
  contact_person text check (char_length(contact_person) <= 120),
  email text check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' and char_length(email) <= 254),
  phone text check (char_length(phone) <= 40),
  address text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_name_trgm_idx on public.clients using gin (company_name extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Projects (3.3)
-- ---------------------------------------------------------------------------
create sequence public.project_code_seq;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  -- Human-readable Project ID, e.g. BLX-26-0007. Filled in by the trigger below.
  code text not null default '' unique,
  client_id uuid not null references public.clients (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 160),
  category public.project_category not null default 'other',
  description text,
  budget_paise bigint check (budget_paise >= 0),
  start_date date,
  deadline date,
  status public.project_status not null default 'new',
  reference_links text[] not null default '{}',
  notes text,
  completed_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_dates_ok check (deadline is null or start_date is null or deadline >= start_date)
);
create index projects_client_idx on public.projects (client_id);
create index projects_status_deadline_idx on public.projects (status, deadline);

create or replace function public.projects_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and coalesce(new.code, '') = '' then
    new.code := 'BLX-' || to_char(now(), 'YY') || '-' || lpad(nextval('public.project_code_seq')::text, 4, '0');
  end if;
  -- completed_at drives "average completion time" in the reports
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    new.completed_at := now();
  elsif new.status <> 'completed' then
    new.completed_at := null;
  end if;
  return new;
end $$;

create trigger projects_before_write before insert or update on public.projects
  for each row execute function public.projects_before_write();

-- Assigned designer(s)
create table public.project_assignees (
  project_id uuid not null references public.projects (id) on delete cascade,
  staff_id uuid not null references public.staff (id) on delete cascade,
  role text check (char_length(role) <= 80),
  assigned_at timestamptz not null default now(),
  primary key (project_id, staff_id)
);
create index project_assignees_staff_idx on public.project_assignees (staff_id);

-- ---------------------------------------------------------------------------
-- Tasks (3.4)
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  priority public.task_priority not null default 'medium',
  status public.task_status not null default 'todo',
  due_date date,
  revision_count integer not null default 0 check (revision_count >= 0),
  feedback text,
  -- Order inside a Kanban column (fractional, so a card can be dropped between two others).
  position double precision not null default 0,
  completed_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_project_idx on public.tasks (project_id);
create index tasks_status_due_idx on public.tasks (status, due_date);

create or replace function public.tasks_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- every round sent back for revision is counted
  if tg_op = 'UPDATE' and new.status = 'revision_required' and old.status is distinct from 'revision_required' then
    new.revision_count := old.revision_count + 1;
  end if;
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    new.completed_at := now();
  elsif new.status <> 'completed' then
    new.completed_at := null;
  end if;
  return new;
end $$;

create trigger tasks_before_write before insert or update on public.tasks
  for each row execute function public.tasks_before_write();

create table public.task_assignees (
  task_id uuid not null references public.tasks (id) on delete cascade,
  staff_id uuid not null references public.staff (id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (task_id, staff_id)
);
create index task_assignees_staff_idx on public.task_assignees (staff_id);

-- ---------------------------------------------------------------------------
-- Meetings & calendar (3.5)
-- ---------------------------------------------------------------------------
create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  project_id uuid references public.projects (id) on delete set null,
  agenda text,
  -- Google Meet or any other meeting link (stored, not generated, in version 1)
  meeting_url text check (meeting_url ~* '^https?://' and char_length(meeting_url) <= 500),
  notes text,
  follow_ups text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meetings_time_ok check (ends_at > starts_at)
);
create index meetings_starts_idx on public.meetings (starts_at);

-- A participant is a staff member, a client contact or an outside guest (exactly one).
create table public.meeting_participants (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  staff_id uuid references public.staff (id) on delete cascade,
  client_id uuid references public.clients (id) on delete cascade,
  guest_name text check (char_length(guest_name) <= 120),
  guest_email text check (guest_email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  constraint meeting_participant_one_kind check (num_nonnulls(staff_id, client_id, guest_email) = 1)
);
create unique index meeting_participants_staff_uq on public.meeting_participants (meeting_id, staff_id) where staff_id is not null;
create unique index meeting_participants_client_uq on public.meeting_participants (meeting_id, client_id) where client_id is not null;
