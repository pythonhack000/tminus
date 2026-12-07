-- Idea atlas: where cloned booking apps come from (read-only catalogue) and the owner's own product ideas.
create type idea_status as enum ('spark', 'research', 'building', 'launched', 'shelved');
create type idea_source_kind as enum ('design', 'generator', 'components', 'template', 'engine', 'platform');

create table idea_sources (
  id uuid primary key default gen_random_uuid(),
  kind idea_source_kind not null,
  name text not null unique,
  url text not null,
  note text not null,
  sort int not null default 0
);

-- user_id null marks a starter idea: shared, read-only, written only by migrations.
create table ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  pitch text not null default '' check (char_length(pitch) <= 2000),
  niche text check (char_length(niche) <= 80),
  edge text check (char_length(edge) <= 600),
  next_step text check (char_length(next_step) <= 300),
  status idea_status not null default 'spark',
  from_starter uuid references ideas on delete set null,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ideas_user_idx on ideas (user_id, updated_at desc);

create function touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger ideas_touch before update on ideas for each row execute function touch_updated_at();

alter table idea_sources enable row level security;
alter table ideas enable row level security;
revoke all on idea_sources, ideas from anon;
grant select on idea_sources to authenticated;
grant select, insert, update, delete on ideas to authenticated;
grant all on idea_sources, ideas to service_role;

create policy idea_sources_read on idea_sources for select to authenticated using (true);
create policy ideas_read on ideas for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy ideas_insert on ideas for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy ideas_update on ideas for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ideas_delete on ideas for delete to authenticated
  using (user_id = (select auth.uid()));

-- A quick idea from a Claude session (scripts/tminus-report.py idea), through the progress function.
create function add_idea(p_user uuid, p_title text, p_pitch text, p_niche text)
returns uuid
language sql security definer set search_path = public as $$
  insert into ideas (user_id, title, pitch, niche)
  values (p_user, btrim(p_title), coalesce(btrim(p_pitch), ''), nullif(btrim(p_niche), ''))
  returning id;
$$;
revoke execute on function add_idea(uuid, text, text, text) from public, anon, authenticated;
grant execute on function add_idea(uuid, text, text, text) to service_role;

insert into idea_sources (kind, name, url, note, sort) values
  ('design', 'Mobbin', 'https://mobbin.com', 'Screens of shipped iOS and Android apps. Booking flows are lifted from here screen by screen.', 1),
  ('design', 'Dribbble', 'https://dribbble.com', 'Concept shots. Most "car wash app" UIs on Instagram start as a Dribbble shot.', 2),
  ('design', 'Figma Community', 'https://www.figma.com/community', 'Free UI kits for booking, salons and delivery, duplicated and restyled.', 3),
  ('design', 'Behance', 'https://www.behance.net', 'Full case studies with every screen of a flow.', 4),
  ('generator', 'v0', 'https://v0.app', 'Prompt or screenshot to a React and shadcn/ui page.', 1),
  ('generator', 'Lovable', 'https://lovable.dev', 'Prompt to a full app with Supabase auth and database wired in.', 2),
  ('generator', 'Bolt', 'https://bolt.new', 'Full-stack app in the browser from a prompt, deploys in one click.', 3),
  ('generator', 'Replit Agent', 'https://replit.com', 'Builds and hosts the app from a chat.', 4),
  ('components', 'shadcn/ui', 'https://ui.shadcn.com', 'The default look of generated apps: cards, calendars, date pickers.', 1),
  ('components', '21st.dev', 'https://21st.dev', 'Community React components, copied in by prompt.', 2),
  ('components', 'Magic UI', 'https://magicui.design', 'Animated landing blocks: marquees, shimmer buttons, number tickers.', 3),
  ('components', 'Aceternity UI', 'https://ui.aceternity.com', 'Hero effects and spotlight cards seen on every SaaS landing.', 4),
  ('template', 'CodeCanyon', 'https://codecanyon.net', 'Ready booking and on-demand service apps (Flutter, Laravel) sold for a one-time price, then rebranded.', 1),
  ('template', 'ThemeForest', 'https://themeforest.net', 'Admin dashboards and landing templates that pair with those apps.', 2),
  ('engine', 'Cal.com', 'https://github.com/calcom/cal.com', 'Open-source scheduling: availability, slots, payments, webhooks.', 1),
  ('engine', 'Easy!Appointments', 'https://easyappointments.org', 'Self-hosted appointment booking for services and providers, PHP.', 2),
  ('engine', 'QloApps', 'https://qloapps.com', 'Open-source hotel booking and channel manager.', 3),
  ('platform', 'Telegram Mini Apps', 'https://core.telegram.org/bots/webapps', 'Web apps inside Telegram: no store review, login and payments built in. Where CIS users already are.', 1);

insert into ideas (user_id, title, pitch, niche, edge, next_step, status, sort) values
  (null, 'One booking core, many niches',
   'Service, resource, slot, booking, payment, notifications. Each niche (car wash, garage, pitch, barber) is a config: names, slot length, resources, price rules.',
   'platform',
   'Every Instagram clone rebuilds the same six tables. Build them once and sell a niche in a day.',
   'Model the six entities and a niche config file.', 'spark', 1),
  (null, 'Car wash booking in Telegram',
   'Pick a box and a time, pay in the chat, get a reminder 30 minutes before. The owner sees the day as a grid of boxes.',
   'car wash',
   'A Telegram Mini App: no install, the customer is already in Telegram.',
   'Talk to two car washes in Dushanbe about how they book today.', 'spark', 2),
  (null, 'Garage booking with car history by plate',
   'Book a service slot; every job is saved against the licence plate. The garage and the driver see the full history, and the app reminds about the next oil change by date or mileage.',
   'garage',
   'Car history by licence plate plus automatic service reminders. A clone has bookings; this keeps the customer.',
   'Define the service record: plate, mileage, job, parts, next due.', 'spark', 3),
  (null, 'Mini-football pitch hours',
   'Hourly slots on city pitches, split payment between the team, a waitlist when a slot frees up.',
   'stadium',
   'Split payment and a waitlist: the two things that hurt when booking by phone.',
   'Count the pitches in Dushanbe and how they take bookings.', 'spark', 4);
