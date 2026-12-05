-- Phase 3 database tests: assignment history, Kanban ordering, access to the new screens' tables.
-- Run with:  npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email, aud, role) values
  ('31111111-1111-1111-1111-111111111111', 'admin3@test.local', 'authenticated', 'authenticated'),
  ('32222222-2222-2222-2222-222222222222', 'nobody3@test.local', 'authenticated', 'authenticated');
update public.profiles set role = 'admin', full_name = 'Phase Admin' where id = '31111111-1111-1111-1111-111111111111';

-- ---------------------------------------------------------------- admin
set local role authenticated;
set local request.jwt.claims = '{"sub":"31111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into public.staff (id, full_name, work_type) values ('e3000000-0000-4000-8000-000000000001', 'Tara Sen', 'freelance');
insert into public.clients (id, company_name) values ('e3000000-0000-4000-8000-000000000002', 'Phase Three Co');
insert into public.projects (id, client_id, name) values ('e3000000-0000-4000-8000-000000000003', 'e3000000-0000-4000-8000-000000000002', 'Menu cards');
insert into public.tasks (id, project_id, title) values ('e3000000-0000-4000-8000-000000000004', 'e3000000-0000-4000-8000-000000000003', 'Menu layout');

insert into public.project_assignees (project_id, staff_id) values ('e3000000-0000-4000-8000-000000000003', 'e3000000-0000-4000-8000-000000000001');
select ok(exists(select 1 from public.activity_logs where action = 'project.assigned' and entity_id = 'e3000000-0000-4000-8000-000000000003'
                 and summary like 'Tara Sen assigned to BLX-%Menu cards' and actor_id = '31111111-1111-1111-1111-111111111111'),
  'assigning someone to a project is logged on the project, with who did it');

insert into public.task_assignees (task_id, staff_id) values ('e3000000-0000-4000-8000-000000000004', 'e3000000-0000-4000-8000-000000000001');
select ok(exists(select 1 from public.activity_logs where action = 'task.assigned' and entity_id = 'e3000000-0000-4000-8000-000000000004'
                 and summary = 'Tara Sen assigned to Menu layout'), 'assigning someone to a task is logged on the task');

delete from public.task_assignees where task_id = 'e3000000-0000-4000-8000-000000000004';
select ok(exists(select 1 from public.activity_logs where action = 'task.unassigned' and summary = 'Tara Sen removed from Menu layout'),
  'removing someone from a task is logged');

-- Kanban: moving a card inside a column is not an audit event; changing its column is
select is((select count(*)::int from public.activity_logs where entity_id = 'e3000000-0000-4000-8000-000000000004' and action = 'task.updated'), 0, 'no task.updated yet');
update public.tasks set position = 2048 where id = 'e3000000-0000-4000-8000-000000000004';
select is((select count(*)::int from public.activity_logs where entity_id = 'e3000000-0000-4000-8000-000000000004' and action = 'task.updated'), 0,
  'reordering a Kanban card (position only) is not logged');
update public.tasks set status = 'in_progress', position = 1024 where id = 'e3000000-0000-4000-8000-000000000004';
select ok(exists(select 1 from public.activity_logs where entity_id = 'e3000000-0000-4000-8000-000000000004' and action = 'task.status_changed'
                 and summary = 'Task Menu layout → In progress'), 'moving a card to another column is logged as a status change');
update public.tasks set title = 'Menu layout v2' where id = 'e3000000-0000-4000-8000-000000000004';
select ok(exists(select 1 from public.activity_logs where entity_id = 'e3000000-0000-4000-8000-000000000004' and action = 'task.updated'),
  'other edits are still logged');

-- deleting a project cascades to its tasks and assignees without "removed from" noise
delete from public.projects where id = 'e3000000-0000-4000-8000-000000000003';
select is((select count(*)::int from public.activity_logs where action = 'project.unassigned' and entity_id = 'e3000000-0000-4000-8000-000000000003'), 0,
  'a deleted project does not log each assignee as removed');
select ok(exists(select 1 from public.activity_logs where action = 'project.deleted' and entity_id = 'e3000000-0000-4000-8000-000000000003'),
  'the project deletion itself is logged');

-- a client with projects cannot be deleted (the screen relies on this)
insert into public.projects (client_id, name) values ('e3000000-0000-4000-8000-000000000002', 'Signage');
select throws_ok($$ delete from public.clients where id = 'e3000000-0000-4000-8000-000000000002' $$, '23503', null,
  'a client that still has projects cannot be deleted');

-- ---------------------------------------------------------------- signed in, not an admin
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"32222222-2222-2222-2222-222222222222","role":"authenticated"}';
select throws_ok($$ insert into public.project_assignees (project_id, staff_id)
                    values ('e3000000-0000-4000-8000-000000000003', 'e3000000-0000-4000-8000-000000000001') $$,
  '42501', null, 'a non-admin cannot assign people');

select * from finish();
rollback;
