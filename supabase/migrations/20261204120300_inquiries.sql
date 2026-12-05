-- Brandlix management portal, part 4: website inquiries.
-- Project briefs sent from the public Contact page. Rows are written only by the website's
-- server code (service role) after validation, spam checks and rate limiting; visitors never
-- get direct table access.

create type public.inquiry_status as enum ('new', 'contacted', 'qualified', 'converted', 'closed', 'spam');

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  -- Short reference shown to the visitor and in emails, e.g. BX-3F9A2C1B
  reference text not null unique default ('BX-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' and char_length(email) <= 254),
  phone text check (char_length(phone) <= 40),
  company text check (char_length(company) <= 160),
  services text[] not null default '{}',
  budget text check (char_length(budget) <= 80),
  timeline text check (char_length(timeline) <= 80),
  package text check (char_length(package) <= 120),
  message text check (char_length(message) <= 5000),
  source text not null default 'contact_brief' check (char_length(source) <= 40),
  status public.inquiry_status not null default 'new',
  admin_notes text,
  client_id uuid references public.clients (id) on delete set null,
  -- salted hash of the sender's IP, only for rate limiting (the raw IP is never stored)
  ip_hash text,
  user_agent text check (char_length(user_agent) <= 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index inquiries_status_created_idx on public.inquiries (status, created_at desc);
create index inquiries_ip_created_idx on public.inquiries (ip_hash, created_at desc);
create index inquiries_search_trgm_idx on public.inquiries
  using gin ((coalesce(name, '') || ' ' || coalesce(email, '') || ' ' || coalesce(company, '')) extensions.gin_trgm_ops);
