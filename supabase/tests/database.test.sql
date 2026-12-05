-- Database tests: access rules (RLS + privileges) and business rules.
-- Run with:  npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

-- two accounts: an admin, and a signed-in account without any role
insert into auth.users (id, email, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'admin@test.local', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'nobody@test.local', 'authenticated', 'authenticated');
update public.profiles set role = 'admin', full_name = 'Test Admin' where id = '11111111-1111-1111-1111-111111111111';

select is((select count(*)::int from public.profiles where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  2, 'every new account gets a profile');
select is((select role::text from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  null, 'a new account has no role (no access) by default');

-- ---------------------------------------------------------------- visitors (anon)
select is(has_table_privilege('anon', 'public.inquiries', 'select'), false, 'anon cannot read inquiries');
select is(has_table_privilege('anon', 'public.inquiries', 'insert'), false, 'anon cannot write inquiries directly');
select is(has_table_privilege('anon', 'public.projects', 'select'), false, 'anon cannot read projects');
select is(has_table_privilege('anon', 'public.work_entry_balances', 'select'), false, 'anon cannot read payment balances');
select is(has_table_privilege('anon', 'public.activity_logs', 'select'), false, 'anon cannot read the audit trail');

-- a row created by the website (service role / superuser here)
insert into public.inquiries (name, email, services, budget, timeline, message)
values ('Asha Rao', 'asha@example.com', '{"Brand identity"}', 'Flexible', 'Flexible', 'Hello');

-- ---------------------------------------------------------------- signed in, but not an admin
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is(public.is_admin(), false, 'a role-less account is not an admin');
select is_empty($$ select * from public.inquiries $$, 'non-admin sees no inquiries');
select is_empty($$ select * from public.activity_logs $$, 'non-admin sees no activity');
select throws_ok($$ insert into public.clients (company_name) values ('Sneaky Ltd') $$, '42501', null, 'non-admin cannot create clients');
select throws_ok($$ update public.profiles set role = 'admin' where id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null, 'an account cannot give itself the admin role');
select is((select count(*)::int from public.profiles), 1, 'non-admin sees only its own profile');

-- ---------------------------------------------------------------- admin
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(public.is_admin(), true, 'the admin is recognised');
select is((select count(*)::int from public.inquiries where email = 'asha@example.com' and message = 'Hello'), 1, 'admin sees website inquiries');
select matches((select reference from public.inquiries where message = 'Hello' limit 1), '^BX-[0-9A-F]{8}$', 'inquiries get a short reference');

insert into public.clients (company_name) values ('Test Bakery');
insert into public.projects (client_id, name, category, start_date, deadline)
select id, 'Bakery identity', 'logo_branding', current_date, current_date + 30 from public.clients where company_name = 'Test Bakery';
select matches((select code from public.projects where name = 'Bakery identity'), '^BLX-\d{2}-\d{4}$', 'projects get a readable Project ID');
select throws_ok($$ insert into public.projects (client_id, name, start_date, deadline)
                    select id, 'Backwards', current_date, current_date - 1 from public.clients limit 1 $$,
  '23514', null, 'a deadline before the start date is rejected');

insert into public.tasks (project_id, title) select id, 'Logo concepts' from public.projects where name = 'Bakery identity';
update public.tasks set status = 'revision_required' where title = 'Logo concepts';
update public.tasks set status = 'in_progress' where title = 'Logo concepts';
update public.tasks set status = 'revision_required' where title = 'Logo concepts';
select is((select revision_count from public.tasks where title = 'Logo concepts'), 2, 'each revision round is counted');
update public.tasks set status = 'completed' where title = 'Logo concepts';
select isnt((select completed_at from public.tasks where title = 'Logo concepts'), null, 'completing a task stamps completed_at');

select ok(exists(select 1 from public.activity_logs where action = 'project.created'
                 and actor_id = '11111111-1111-1111-1111-111111111111'), 'creating a project is logged with its author');
select ok(exists(select 1 from public.activity_logs where action = 'task.status_changed'
                 and summary like 'Task Logo concepts → %'), 'task status changes are logged as readable sentences');
select throws_ok($$ delete from public.activity_logs $$, '42501', null, 'the audit trail cannot be deleted');

-- files: versions count up; revision requests need feedback
insert into public.file_assets (project_id, title, kind) select id, 'Primary logo', 'draft' from public.projects where name = 'Bakery identity';
insert into public.file_versions (asset_id, storage_path, original_name, size_bytes)
select id, 'projects/x/logo-a.ai', 'logo-a.ai', 1000 from public.file_assets where title = 'Primary logo';
insert into public.file_versions (asset_id, storage_path, original_name, size_bytes)
select id, 'projects/x/logo-b.ai', 'logo-b.ai', 1200 from public.file_assets where title = 'Primary logo';
select results_eq($$ select v.version from public.file_versions v join public.file_assets a on a.id = v.asset_id where a.title = 'Primary logo' order by v.version $$, $$ values (1), (2) $$, 'file versions are numbered 1, 2, …');
select is((select approval_status::text from public.file_version_status where original_name = 'logo-b.ai'), 'pending_review', 'a new version starts as pending review');
select throws_ok($$ insert into public.approval_events (file_version_id, status) select id, 'revision_required' from public.file_versions where original_name = 'logo-b.ai' $$,
  '23514', null, 'a revision request without feedback is rejected');
insert into public.approval_events (file_version_id, status) select id, 'approved' from public.file_versions where original_name = 'logo-b.ai';
select is((select approval_status::text from public.file_version_status where original_name = 'logo-b.ai'), 'approved', 'the latest review decides the status');

-- payments: balances are computed; overpayment is blocked
insert into public.staff (full_name, work_type, rate_type, agreed_rate_paise) values ('Meera Iyer', 'freelance', 'per_design', 500000);
insert into public.work_entries (staff_id, description, rate_type, rate_paise, quantity)
select id, 'Social posts', 'per_design', 500000, 2 from public.staff where full_name = 'Meera Iyer';
insert into public.payouts (work_entry_id, amount_paise, method) select id, 400000, 'upi' from public.work_entries where description = 'Social posts';
select results_eq($$ select gross_paise, paid_paise, balance_paise, payment_status::text from public.work_entry_balances where description = 'Social posts' $$,
  $$ values (1000000::bigint, 400000::bigint, 600000::bigint, 'partially_paid') $$, 'gross, paid, balance and status are computed');
select throws_ok($$ insert into public.payouts (work_entry_id, amount_paise) select id, 700000 from public.work_entries where description = 'Social posts' $$,
  '23514', null, 'a payment above the remaining balance is rejected');
select ok(exists(select 1 from public.activity_logs where action = 'payment.recorded' and summary = 'Payment recorded: ₹4,000 to Meera Iyer'),
  'payments are logged with Indian rupee formatting');

reset role;
select is(public.format_inr(15000000), '₹1,50,000', 'format_inr uses Indian digit grouping');

select * from finish();
rollback;
