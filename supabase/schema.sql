create table if not exists public.startups (
  id uuid primary key default gen_random_uuid(),
  name text,
  email text,
  company text,
  role text,
  hook text,
  location text,
  funding text,
  what text,
  fit text,
  domain text,
  website text,
  founder_full_name text,
  founder_title text,
  email_type text,
  email_source_url text,
  email_confidence text,
  mx_checked boolean default false,
  smtp_status text,
  other_contacts text,
  linkedin_company_url text,
  sector text,
  stage text,
  funding_date text,
  investors text,
  founded_year int,
  team_size text,
  careers_url text,
  company_source_url text,
  notes text,
  is_india boolean default false,
  contact_quality text,
  unique (domain, email)
);

create table if not exists public.profile (
  id uuid primary key,
  full_name text,
  email text,
  education jsonb,
  experience jsonb,
  projects jsonb,
  target_roles text[],
  preferred_sectors text[],
  cities text[],
  skills text[],
  interests text[],
  raw_text text,
  created_at timestamptz default now()
);

alter table public.profile
  add column if not exists target_roles text[],
  add column if not exists preferred_sectors text[],
  add column if not exists cities text[];

create table if not exists public.outreach (
  id uuid primary key,
  startup_id uuid references public.startups (id),
  subject text,
  body text,
  status text default 'new' check (
    status in ('new', 'drafted', 'test_sent', 'sent', 'followed_up', 'replied', 'skip')
  ),
  sent_at timestamptz,
  updated_at timestamptz default now(),
  score numeric,
  reasons jsonb,
  notes text
);

alter table public.outreach
  add column if not exists notes text;

-- This demo disables RLS for simplicity; enable it and add policies before production use.
alter table public.startups disable row level security;
alter table public.profile disable row level security;
alter table public.outreach disable row level security;
