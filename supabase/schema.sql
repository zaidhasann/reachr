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

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profile_id_auth_users_fkey'
      and conrelid = 'public.profile'::regclass
  ) then
    alter table public.profile
      add constraint profile_id_auth_users_fkey
      foreign key (id) references auth.users (id)
      on delete cascade not valid;
  end if;
end;
$$;

alter table public.profile
  add column if not exists target_roles text[],
  add column if not exists preferred_sectors text[],
  add column if not exists cities text[];

create table if not exists public.outreach (
  id uuid primary key,
  profile_id uuid references public.profile (id) on delete cascade,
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
  add column if not exists notes text,
  add column if not exists profile_id uuid references public.profile (id) on delete cascade;

create index if not exists outreach_profile_id_updated_at_idx
  on public.outreach (profile_id, updated_at desc);

alter table public.startups enable row level security;
alter table public.profile enable row level security;
alter table public.outreach enable row level security;

drop policy if exists "Authenticated users can read startups"
  on public.startups;
create policy "Authenticated users can read startups"
  on public.startups for select to authenticated
  using (true);

drop policy if exists "Users can read their profile"
  on public.profile;
create policy "Users can read their profile"
  on public.profile for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Users can create their profile"
  on public.profile;
create policy "Users can create their profile"
  on public.profile for insert to authenticated
  with check (id = (select auth.uid()));

drop policy if exists "Users can update their profile"
  on public.profile;
create policy "Users can update their profile"
  on public.profile for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Users can read their outreach"
  on public.outreach;
create policy "Users can read their outreach"
  on public.outreach for select to authenticated
  using (profile_id = (select auth.uid()));

drop policy if exists "Users can create their outreach"
  on public.outreach;
create policy "Users can create their outreach"
  on public.outreach for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and exists (
      select 1
      from public.startups
      where startups.id = outreach.startup_id
    )
  );

drop policy if exists "Users can update their outreach"
  on public.outreach;
create policy "Users can update their outreach"
  on public.outreach for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

drop policy if exists "Users can delete their outreach"
  on public.outreach;
create policy "Users can delete their outreach"
  on public.outreach for delete to authenticated
  using (profile_id = (select auth.uid()));
