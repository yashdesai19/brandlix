-- Brandlix management portal, part 5: audit trail, row-level security, privileges, storage.

-- ---------------------------------------------------------------------------
-- Activity log / audit trail (brief §2 "Recent Activity" and §7 "Audit trail")
-- Written only by triggers, so no create/edit/delete/approval/payment can skip it.
-- ---------------------------------------------------------------------------
create table public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null, -- NULL = the website or the system
  action text not null,          -- e.g. project.created, task.status_changed, payment.recorded
  entity_type text not null,
  entity_id uuid,
  summary text not null,         -- ready-to-show sentence
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_entity_idx on public.activity_logs (entity_type, entity_id, created_at desc);

create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  entity text := tg_argv[0];
  rec jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  prev jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  noun text := initcap(replace(entity, '_', ' '));
  label text;
  act text;
  msg text;
  target uuid;
  extra jsonb := '{}'::jsonb;
begin
  -- an update that changes nothing but updated_at is not worth a log line
  if tg_op = 'UPDATE' and (rec - 'updated_at') = (prev - 'updated_at') then
    return null;
  end if;

  label := case entity
    when 'project' then concat_ws(' ', rec ->> 'code', rec ->> 'name')
    when 'staff' then rec ->> 'full_name'
    when 'client' then rec ->> 'company_name'
    when 'inquiry' then rec ->> 'name'
    when 'work_entry' then rec ->> 'description'
    else coalesce(rec ->> 'title', rec ->> 'name')
  end;
  target := case when entity = 'approval' then (rec ->> 'file_version_id')::uuid else (rec ->> 'id')::uuid end;

  if entity = 'file' then
    act := 'file.uploaded';
    msg := format('File uploaded: %s (v%s)', rec ->> 'original_name', rec ->> 'version');
  elsif entity = 'approval' then
    select v.original_name || ' v' || v.version into label
    from public.file_versions v where v.id = target;
    act := 'approval.' || (rec ->> 'status');
    msg := case rec ->> 'status'
             when 'approved' then 'Design approved: '
             when 'revision_required' then 'Revision requested: '
             else 'Sent for review: '
           end || coalesce(label, 'file');
  elsif entity = 'payment' then
    select s.full_name into label
    from public.work_entries w join public.staff s on s.id = w.staff_id
    where w.id = (rec ->> 'work_entry_id')::uuid;
    act := 'payment.' || case tg_op when 'INSERT' then 'recorded' when 'UPDATE' then 'updated' else 'deleted' end;
    msg := format('Payment %s: %s to %s',
                  case tg_op when 'INSERT' then 'recorded' when 'UPDATE' then 'edited' else 'deleted' end,
                  public.format_inr((rec ->> 'amount_paise')::bigint), coalesce(label, 'freelancer'));
    extra := jsonb_build_object('amount_paise', (rec ->> 'amount_paise')::bigint);
  elsif tg_op = 'INSERT' then
    act := entity || '.created';
    msg := case entity when 'inquiry' then format('New inquiry from %s', label) else format('%s added: %s', noun, label) end;
  elsif tg_op = 'DELETE' then
    act := entity || '.deleted';
    msg := format('%s deleted: %s', noun, label);
  elsif rec ->> 'status' is distinct from prev ->> 'status' then
    act := entity || '.status_changed';
    msg := format('%s %s → %s', noun, label, public.humanize(rec ->> 'status'));
    extra := jsonb_build_object('from', prev ->> 'status', 'to', rec ->> 'status');
  else
    act := entity || '.updated';
    msg := format('%s updated: %s', noun, label);
  end if;

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, summary, meta)
  values ((select auth.uid()), act, entity, target, msg, jsonb_build_object('op', lower(tg_op)) || extra);
  return null;
end $$;

create trigger log_staff after insert or update or delete on public.staff
  for each row execute function public.log_activity('staff');
create trigger log_clients after insert or update or delete on public.clients
  for each row execute function public.log_activity('client');
create trigger log_projects after insert or update or delete on public.projects
  for each row execute function public.log_activity('project');
create trigger log_tasks after insert or update or delete on public.tasks
  for each row execute function public.log_activity('task');
create trigger log_meetings after insert or update or delete on public.meetings
  for each row execute function public.log_activity('meeting');
create trigger log_file_versions after insert on public.file_versions
  for each row execute function public.log_activity('file');
create trigger log_approvals after insert on public.approval_events
  for each row execute function public.log_activity('approval');
create trigger log_work_entries after insert or update or delete on public.work_entries
  for each row execute function public.log_activity('work_entry');
create trigger log_payouts after insert or update or delete on public.payouts
  for each row execute function public.log_activity('payment');
create trigger log_inquiries after insert or update or delete on public.inquiries
  for each row execute function public.log_activity('inquiry');

-- ---------------------------------------------------------------------------
-- updated_at on every table that has it
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['staff', 'clients', 'projects', 'tasks', 'meetings', 'file_assets', 'work_entries',
                           'payouts', 'messages', 'daily_reports', 'inquiries'] loop
    execute format('create trigger %1$s_updated_at before update on public.%1$I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row-level security: everything is admin-only in version 1.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['staff', 'clients', 'projects', 'project_assignees', 'tasks', 'task_assignees', 'meetings',
                           'meeting_participants', 'file_assets', 'file_versions', 'work_entries', 'payouts',
                           'messages', 'daily_reports', 'inquiries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "admins manage %1$s" on public.%1$I for all to authenticated '
                   'using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- review history is append-only
alter table public.approval_events enable row level security;
create policy "admins read approvals" on public.approval_events for select to authenticated
  using ((select public.is_admin()));
create policy "admins add approvals" on public.approval_events for insert to authenticated
  with check ((select public.is_admin()));

-- the audit trail is read-only for everyone (rows come from the trigger)
alter table public.activity_logs enable row level security;
create policy "admins read activity" on public.activity_logs for select to authenticated
  using ((select public.is_admin()));

alter table public.profiles enable row level security;
create policy "read own or all as admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Privileges (defence in depth: RLS decides rows, privileges decide what is possible at all)
-- ---------------------------------------------------------------------------
-- Visitors (anon) get nothing here. Public website content tables added later must grant
-- anon SELECT explicitly.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke insert, update, delete on public.activity_logs from authenticated;
revoke update, delete on public.approval_events from authenticated;
-- an account may change its own display name, never its role or active flag
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for project files (time-limited signed URLs only)
-- 50 MB is the per-file maximum on Supabase's free plan; raise it on a paid plan.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('project-files', 'project-files', false, 52428800)
on conflict (id) do nothing;

create policy "admins read project files" on storage.objects for select to authenticated
  using (bucket_id = 'project-files' and (select public.is_admin()));
create policy "admins upload project files" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-files' and (select public.is_admin()));
create policy "admins update project files" on storage.objects for update to authenticated
  using (bucket_id = 'project-files' and (select public.is_admin()));
create policy "admins delete project files" on storage.objects for delete to authenticated
  using (bucket_id = 'project-files' and (select public.is_admin()));
