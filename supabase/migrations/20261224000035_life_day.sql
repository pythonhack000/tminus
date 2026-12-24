-- One move at a time: what he does by hand, what he waved away today, what Lilith already asked for, and one board the app and the bot both read.

-- Prayers are ticked for himself. They are never counted, scored or mentioned by the bot.
create table day_marks (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  what text not null check (what in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha')),
  at timestamptz not null default now(),
  primary key (user_id, day, what)
);

-- A finished move the database cannot see by itself: a habit, a sitting over a step too big to close in one go, or the week's episode put out for people to see. Steps, applications, money and notes become scenes from their own tables.
create table scenes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('body', 'film', 'biz', 'money', 'work', 'post')),
  note text check (char_length(note) <= 300),
  -- The clip or photo he sent to the bot. The file stays in Telegram.
  media text check (media in ('photo', 'video', 'round')),
  tg_file_id text,
  tg_message_id bigint,
  at timestamptz not null default now(),
  unique (user_id, tg_message_id)
);
create index scenes_user_idx on scenes (user_id, at desc);

create table move_skips (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  key text not null check (char_length(key) between 1 and 60),
  at timestamptz not null default now(),
  primary key (user_id, day, key)
);

-- One row per message Lilith sent with a move, so a slot is never sent twice and a clip knows what it answers.
create table move_calls (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  slot text not null check (slot in ('morning', 'noon', 'dusk', 'night', 'episode')),
  key text not null check (char_length(key) between 1 and 60),
  at timestamptz not null default now(),
  primary key (user_id, day, slot)
);

alter table day_marks enable row level security;
alter table scenes enable row level security;
alter table move_skips enable row level security;
alter table move_calls enable row level security;
revoke all on day_marks, scenes, move_skips, move_calls from anon, authenticated;
grant select, insert, update, delete on day_marks, move_skips to authenticated;
grant select, delete on scenes to authenticated;
grant insert (kind, note) on scenes to authenticated;
grant all on day_marks, scenes, move_skips, move_calls to service_role;
create policy day_marks_own on day_marks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy scenes_own on scenes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy move_skips_own on move_skips for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The existing grants and the owner policy on life_settings cover the new column.
alter table life_settings add column week_plan jsonb check (jsonb_typeof(week_plan) = 'object');

-- Everything the next move is chosen from. Runs with the caller's rights, so row security decides what a signed-in user sees.
create function move_board(p_day date, p_user uuid default null)
returns jsonb language sql stable security invoker set search_path = public as $$
  with me as (select coalesce((select auth.uid()), p_user) as id),
  since as (select (date_trunc('week', p_day::timestamp) - interval '7 days') at time zone 'Asia/Dushanbe' as at),
  mine as (
    select t.id, t.opportunity_id, t.status, o.kind, coalesce(o.prize_usd, 0) > 0 as prize, coalesce(ov.fields ->> 'title', o.title) as title,
           case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as deadline
      from tracks t
      join opportunities o on o.id = t.opportunity_id
      left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = t.user_id
     where t.user_id = (select id from me)
  ),
  steps as (
    select distinct on (m.track_id, (m.done_at at time zone 'Asia/Dushanbe')::date)
           'step' as kind, m.done_at as at, mine.title || ': ' || m.title as title, null::text as cat
      from milestones m join mine on mine.id = m.track_id
     where m.done_at >= (select at from since)
     order by m.track_id, (m.done_at at time zone 'Asia/Dushanbe')::date, m.done_at desc
  ),
  seen as (
    select kind, at, title, cat from steps
    union all
    select case e.kind when 'submitted' then 'sent' when 'won' then 'won' else 'money' end, e.at, e.title, mine.kind::text
      from life_events e left join mine on mine.id = e.ref
     where e.user_id = (select id from me) and e.kind in ('submitted', 'won', 'money') and e.at >= (select at from since)
    union all
    select 'idea', n.created_at, n.body, null
      from inbox_notes n where n.user_id = (select id from me) and n.transcribed and n.created_at >= (select at from since)
    union all
    select s.kind, s.at, s.note, null
      from scenes s where s.user_id = (select id from me) and s.at >= (select at from since)
  )
  select jsonb_build_object(
    'tracks', coalesce((
      select jsonb_agg(jsonb_build_object('id', mine.id, 'opp', mine.opportunity_id, 'kind', mine.kind, 'title', mine.title, 'deadline', mine.deadline, 'prize', mine.prize,
                                          'step', (select jsonb_build_object('id', m.id, 'title', m.title) from milestones m
                                                    where m.track_id = mine.id and m.done_at is null order by m.sort, m.id limit 1)))
        from mine where mine.status in ('want', 'drafting', 'ready', 'in_progress')), '[]'::jsonb),
    'scenes', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'at', at, 'title', left(title, 160), 'cat', cat) order by at) from seen), '[]'::jsonb),
    'skips', coalesce((select jsonb_agg(key) from move_skips where user_id = (select id from me) and day = p_day), '[]'::jsonb),
    'filmed', exists (select 1 from scenes where user_id = (select id from me) and kind = 'film'),
    -- Money that really came in; a prize paid in parts counts by what was paid.
    'cash', coalesce((
      select jsonb_agg(jsonb_build_object('sum', case when arrived then amount else paid end, 'currency', currency, 'day', received_on))
        from incomes where user_id = (select id from me) and (arrived or paid > 0)), '[]'::jsonb),
    'goal', (select jsonb_build_object('sum', goal_amount, 'currency', goal_currency, 'by', goal_by, 'usd', usd_rate, 'rub', rub_rate, 'eur', eur_rate)
               from life_settings where user_id = (select id from me)),
    'plan', (select week_plan from life_settings where user_id = (select id from me)),
    'voice', coalesce((select voice from life_settings where user_id = (select id from me)), 'loud'));
$$;
revoke execute on function move_board(date, uuid) from public, anon;
grant execute on function move_board(date, uuid) to authenticated, service_role;

-- Every quarter of an hour the function checks whether one of the day's slots has come; Sunday evening it cuts the week's episode.
select cron.schedule('life-move', '*/15 * * * *', $$select public.call_edge('life-daily?run=move')$$);
select cron.schedule('life-episode', '30 15 * * 0', $$select public.call_edge('life-daily?run=episode')$$);
