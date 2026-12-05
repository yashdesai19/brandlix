-- Brandlix management portal, Phase 3: staff, clients, projects and tasks screens.
-- 1. Assigning and unassigning people is written to the audit trail (project and task history).
-- 2. Reordering Kanban cards (a `position`-only change) is not logged: it is layout, not work.
-- 3. Index for loading a Kanban column in card order.

-- ---------------------------------------------------------------------------
-- 1. Assignment history
-- ---------------------------------------------------------------------------
create or replace function public.log_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  entity text := tg_argv[0]; -- 'project' or 'task'
  staff uuid := (rec ->> 'staff_id')::uuid;
  parent_id uuid;
  parent_label text;
  person text;
begin
  select s.full_name into person from public.staff s where s.id = staff;
  if entity = 'project' then
    parent_id := (rec ->> 'project_id')::uuid;
    select concat_ws(' ', p.code, p.name) into parent_label from public.projects p where p.id = parent_id;
  else
    parent_id := (rec ->> 'task_id')::uuid;
    select t.title into parent_label from public.tasks t where t.id = parent_id;
  end if;

  -- the project, task or person itself is being deleted (cascade): its own log line says enough
  if person is null or parent_label is null then
    return null;
  end if;

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, summary, meta)
  values (
    (select auth.uid()),
    entity || case tg_op when 'INSERT' then '.assigned' else '.unassigned' end,
    entity,
    parent_id,
    case tg_op when 'INSERT' then format('%s assigned to %s', person, parent_label)
               else format('%s removed from %s', person, parent_label) end,
    jsonb_build_object('op', lower(tg_op), 'staff_id', staff)
  );
  return null;
end $$;

create trigger log_project_assignees after insert or delete on public.project_assignees
  for each row execute function public.log_assignment('project');
create trigger log_task_assignees after insert or delete on public.task_assignees
  for each row execute function public.log_assignment('task');

-- ---------------------------------------------------------------------------
-- 2. log_activity: same as part 5, except that a change to nothing but updated_at and
--    position (Kanban ordering) is not logged.
-- ---------------------------------------------------------------------------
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
  -- an update that changes nothing but updated_at (or a card's Kanban position) is not worth a log line
  if tg_op = 'UPDATE' and (rec - 'updated_at' - 'position') = (prev - 'updated_at' - 'position') then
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

-- ---------------------------------------------------------------------------
-- 3. Kanban columns load in card order
-- ---------------------------------------------------------------------------
create index if not exists tasks_status_position_idx on public.tasks (status, position);
