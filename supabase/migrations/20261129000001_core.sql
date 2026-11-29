-- T-minus core schema: shared catalogue + per-user tracking under RLS.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create type opp_kind as enum ('hackathon', 'job', 'internship', 'summer_school', 'fellowship', 'conference', 'course', 'other');
create type opp_mode as enum ('online', 'onsite', 'hybrid');
create type opp_funding as enum ('fully_funded', 'partial', 'free', 'paid');
create type opp_status as enum ('open', 'closed', 'unknown');
create type track_status as enum ('new', 'want', 'skip', 'drafting', 'ready', 'submitted', 'in_progress', 'accepted', 'rejected', 'done');
create type verdict as enum ('yes', 'maybe', 'no');

create table opportunities (
  id uuid primary key default gen_random_uuid(),
  kind opp_kind not null,
  title text not null,
  org text,
  url text not null unique,
  summary text,
  location_country text,
  mode opp_mode,
  apply_deadline timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  funding opp_funding,
  cost_estimate_usd numeric,
  prize_usd numeric,
  requirements jsonb not null default '{}'::jsonb,
  source text,
  discovered_at timestamptz not null default now(),
  last_checked_at timestamptz not null default now(),
  status opp_status not null default 'open'
);

create table opportunity_overrides (
  user_id uuid not null references auth.users on delete cascade,
  opportunity_id uuid not null references opportunities on delete cascade,
  fields jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

create table profile (
  user_id uuid primary key references auth.users on delete cascade,
  citizenships text[] not null default '{}',
  is_student boolean not null default false,
  grad_year int,
  birth_year int,
  english_certs text[] not null default '{}',
  bio text,
  links jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table eligibility (
  user_id uuid not null references auth.users on delete cascade,
  opportunity_id uuid not null references opportunities on delete cascade,
  verdict verdict not null,
  reason text not null,
  source text not null check (source in ('rules', 'llm')),
  stale boolean not null default false,
  checked_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

create table tracks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  opportunity_id uuid not null references opportunities on delete cascade,
  status track_status not null default 'new',
  next_step text,
  next_step_due timestamptz,
  notes text,
  outcome text,
  updated_at timestamptz not null default now(),
  unique (user_id, opportunity_id)
);

create table milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  track_id uuid not null references tracks on delete cascade,
  title text not null,
  due_at timestamptz,
  done_at timestamptz,
  sort int not null default 0
);
create index milestones_track_idx on milestones (track_id);

create table reminders_sent (
  user_id uuid not null references auth.users on delete cascade,
  reminder_key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, reminder_key)
);

-- RLS: catalogue readable by signed-in users, written only by service role (no policy = denied).
alter table opportunities enable row level security;
create policy opportunities_read on opportunities for select to authenticated using (true);

do $$
declare t text;
begin
  foreach t in array array['opportunity_overrides', 'profile', 'eligibility', 'tracks', 'milestones', 'reminders_sent'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy %I on %I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_own', t);
  end loop;
end $$;

-- The app reads this: catalogue with the viewer's overrides, verdict and track merged in.
create view my_opportunities with (security_invoker = true) as
select
  o.id,
  o.kind,
  coalesce(ov.fields ->> 'title', o.title) as title,
  coalesce(ov.fields ->> 'org', o.org) as org,
  o.url,
  coalesce(ov.fields ->> 'summary', o.summary) as summary,
  o.location_country,
  o.mode,
  coalesce((ov.fields ->> 'apply_deadline')::timestamptz, o.apply_deadline) as apply_deadline,
  o.starts_at,
  o.ends_at,
  o.funding,
  o.cost_estimate_usd,
  o.prize_usd,
  o.requirements,
  o.status,
  o.discovered_at,
  e.verdict,
  e.reason,
  t.id as track_id,
  coalesce(t.status, 'new') as track_status
from opportunities o
left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = (select auth.uid())
left join eligibility e on e.opportunity_id = o.id and e.user_id = (select auth.uid())
left join tracks t on t.opportunity_id = o.id and t.user_id = (select auth.uid());

grant select on my_opportunities to authenticated;

-- Explicit grants: anon gets nothing; signed-in users read the catalogue and own their rows (RLS still applies).
grant select on opportunities to authenticated;
grant select, insert, update, delete on opportunity_overrides, profile, tracks, milestones to authenticated;
grant select on eligibility, reminders_sent to authenticated;
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
