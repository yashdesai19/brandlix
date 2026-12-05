-- Brandlix management portal, part 1: foundation.
-- Extensions, shared helpers, user profiles with roles, and is_admin(), the single access check
-- that every row-level security policy uses.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Keeps updated_at current on every table that has one.
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- 'revision_required' -> 'Revision required' (used in activity-log sentences).
create or replace function public.humanize(value text) returns text
language sql immutable set search_path = '' as $$
  select case value
    when 'todo' then 'To do'
    when 'submitted' then 'Submitted for review'
    else upper(left(replace(value, '_', ' '), 1)) || substr(replace(value, '_', ' '), 2)
  end;
$$;

-- 15000000 paise -> '₹1,50,000' (Indian digit grouping, whole rupees).
create or replace function public.format_inr(paise bigint) returns text
language plpgsql immutable set search_path = '' as $$
declare
  rupees bigint := round(paise / 100.0);
  digits text := abs(rupees)::text;
begin
  if length(digits) > 3 then
    digits := regexp_replace(left(digits, length(digits) - 3), '(\d)(?=(\d\d)+$)', '\1,', 'g')
              || ',' || right(digits, 3);
  end if;
  return case when rupees < 0 then '-₹' else '₹' end || digits;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles and roles
-- ---------------------------------------------------------------------------

-- Version 1 uses only 'admin'. 'freelancer' and 'client' are reserved for the future portals.
create type public.app_role as enum ('admin', 'freelancer', 'client');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  role public.app_role,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is
  'One row per sign-in account. role decides access; NULL means no access at all. Grant admin with scripts/create-admin.mjs or SQL.';

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Every new account gets a profile WITHOUT a role, so an account created by mistake has no access.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- The access check used by every policy. SECURITY DEFINER so it can read profiles without
-- recursing through the profiles policies.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and p.active
  );
$$;
comment on function public.is_admin() is 'True when the signed-in user is an active admin.';
