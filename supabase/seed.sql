-- LOCAL DEVELOPMENT ONLY: demo records so the dashboard has something to show.
-- Loaded by `npx supabase db reset` on your machine; never pushed to the live project.
-- Everything here is fictional and marked "(demo)". Create your admin account afterwards with
--   npm run admin:create -- --email you@example.com --name "Your Name"

insert into public.staff (id, full_name, email, skills, work_type, rate_type, agreed_rate_paise, joined_on) values
  ('a0000000-0000-4000-8000-000000000001', 'Asha Rao (demo)', 'asha@example.com', '{"Logo design","Brand identity"}', 'freelance', 'per_project', 2500000, current_date - 200),
  ('a0000000-0000-4000-8000-000000000002', 'Kabir Shah (demo)', 'kabir@example.com', '{"Packaging","Print"}', 'full_time', null, null, current_date - 400),
  ('a0000000-0000-4000-8000-000000000003', 'Meera Iyer (demo)', 'meera@example.com', '{"Social media","Illustration"}', 'freelance', 'per_design', 150000, current_date - 90);

insert into public.clients (id, company_name, contact_person, email) values
  ('b0000000-0000-4000-8000-000000000001', 'Kettle & Crumb Bakery (demo)', 'Riya Patel', 'riya@example.com'),
  ('b0000000-0000-4000-8000-000000000002', 'Orchard Lane Juices (demo)', 'Dev Mehta', 'dev@example.com');

insert into public.projects (id, client_id, name, category, start_date, deadline, status, budget_paise) values
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Bakery identity (demo)', 'logo_branding', current_date - 20, current_date + 5, 'in_progress', 12000000),
  ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'Cake box packaging (demo)', 'packaging', current_date - 5, current_date + 25, 'new', 8000000),
  ('c0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002', 'Launch social kit (demo)', 'social_media', current_date - 40, current_date - 2, 'review', 6000000);

insert into public.project_assignees (project_id, staff_id) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001'),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002'),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003');

insert into public.tasks (project_id, title, priority, status, due_date) values
  ('c0000000-0000-4000-8000-000000000001', 'Logo concepts (demo)', 'high', 'in_progress', current_date + 2),
  ('c0000000-0000-4000-8000-000000000001', 'Colour palette (demo)', 'medium', 'todo', current_date + 4),
  ('c0000000-0000-4000-8000-000000000002', 'Dieline check (demo)', 'medium', 'todo', current_date + 10),
  ('c0000000-0000-4000-8000-000000000003', 'Carousel set (demo)', 'urgent', 'submitted', current_date - 1),
  ('c0000000-0000-4000-8000-000000000003', 'Story covers (demo)', 'low', 'completed', current_date - 3);

insert into public.meetings (title, starts_at, ends_at, project_id, meeting_url) values
  ('Logo review call (demo)', (current_date + time '11:00') at time zone 'Asia/Kolkata', (current_date + time '11:45') at time zone 'Asia/Kolkata', 'c0000000-0000-4000-8000-000000000001', 'https://meet.google.com/demo-demo-demo'),
  ('Packaging kickoff (demo)', (current_date + 2 + time '15:00') at time zone 'Asia/Kolkata', (current_date + 2 + time '16:00') at time zone 'Asia/Kolkata', 'c0000000-0000-4000-8000-000000000002', null);

insert into public.work_entries (id, staff_id, project_id, description, rate_type, rate_paise, quantity) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Identity project (demo)', 'per_project', 2500000, 1),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000003', 'Social posts (demo)', 'per_design', 150000, 12);
insert into public.payouts (work_entry_id, amount_paise, method, reference) values
  ('d0000000-0000-4000-8000-000000000001', 1000000, 'bank_transfer', 'Advance (demo)'),
  ('d0000000-0000-4000-8000-000000000002', 1800000, 'upi', 'Full payment (demo)');

insert into public.inquiries (name, email, company, services, budget, timeline, message, source) values
  ('Neha Kapoor (demo)', 'neha@example.com', 'Bloom Studio', '{"Brand identity","Social media design"}', '₹50,000 – ₹1,50,000', 'Within 1–2 months', 'We are launching a florist studio and need a full identity.', 'seed'),
  ('Arjun Nair (demo)', 'arjun@example.com', null, '{"Packaging design"}', 'Not sure — please advise', 'Flexible', 'Packaging for a small spice brand.', 'seed');
