-- The whole day as a list: his own things beside the ones that come from the week's plan, and one source of scenes for a week, a month and a year.

create table day_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  -- Days of the week it comes back on, 0 is Monday. A thing for one day has that day instead.
  days smallint[] check (days <@ '{0,1,2,3,4,5,6}'::smallint[] and cardinality(days) > 0),
  on_day date,
  created_at timestamptz not null default now(),
  check (num_nonnulls(days, on_day) = 1)
);
create index day_items_user_idx on day_items (user_id);
alter table day_items enable row level security;
revoke all on day_items from anon, authenticated;
grant select, delete on day_items to authenticated;
grant insert (id, title, days, on_day), update (id, title, days, on_day) on day_items to authenticated;
grant all on day_items to service_role;
create policy day_items_own on day_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The scene keeps the title in its note, so a thing taken off the list stays in the past weeks.
alter table scenes add column item_id uuid references day_items on delete set null;
alter table scenes drop constraint scenes_kind_check;
alter table scenes add constraint scenes_kind_check check (kind in ('body', 'film', 'biz', 'money', 'work', 'post', 'own'));
alter table scenes add constraint scenes_item_check check (item_id is null or kind = 'own');
create unique index scenes_item_once on scenes (item_id, ((at at time zone 'Asia/Dushanbe')::date)) where item_id is not null;
grant insert (item_id) on scenes to authenticated;

-- Everything that happened since a moment. Runs with the caller's rights, so row security decides what a signed-in user sees.
create function life_scenes(p_since timestamptz, p_user uuid default null)
returns table (kind text, at timestamptz, title text, cat text, item uuid)
language sql stable security invoker set search_path = public as $$
  with me as (select coalesce((select auth.uid()), p_user) as id),
  mine as (
    select t.id, o.kind::text as cat, coalesce(ov.fields ->> 'title', o.title) as title
      from tracks t
      join opportunities o on o.id = t.opportunity_id
      left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = t.user_id
     where t.user_id = (select id from me)
  ),
  steps as (
    select distinct on (m.track_id, (m.done_at at time zone 'Asia/Dushanbe')::date)
           'step' as kind, m.done_at as at, mine.title || ': ' || m.title as title
      from milestones m join mine on mine.id = m.track_id
     where m.done_at >= p_since
     order by m.track_id, (m.done_at at time zone 'Asia/Dushanbe')::date, m.done_at desc
  )
  select s.kind, s.at, left(s.title, 160), null::text, null::uuid from steps s
  union all
  select case e.kind when 'submitted' then 'sent' when 'won' then 'won' else 'money' end, e.at, left(e.title, 160), mine.cat, null
    from life_events e left join mine on mine.id = e.ref
   where e.user_id = (select id from me) and e.kind in ('submitted', 'won', 'money') and e.at >= p_since
  union all
  select 'idea', n.created_at, left(n.body, 160), null, null
    from inbox_notes n where n.user_id = (select id from me) and n.transcribed and n.created_at >= p_since
  union all
  select s.kind, s.at, left(s.note, 160), null, s.item_id
    from scenes s where s.user_id = (select id from me) and s.at >= p_since;
$$;
revoke execute on function life_scenes(timestamptz, uuid) from public, anon;
grant execute on function life_scenes(timestamptz, uuid) to authenticated, service_role;

-- One value and not rows: the API cuts a set at a thousand, and a year of scenes is longer than that.
create function life_history(p_from date)
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(s) order by s.at), '[]'::jsonb) from life_scenes(p_from::timestamp at time zone 'Asia/Dushanbe') s;
$$;
revoke execute on function life_history(date) from public, anon;
grant execute on function life_history(date) to authenticated;

create or replace function move_board(p_day date, p_user uuid default null)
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
  )
  select jsonb_build_object(
    'tracks', coalesce((
      select jsonb_agg(jsonb_build_object('id', mine.id, 'opp', mine.opportunity_id, 'kind', mine.kind, 'title', mine.title, 'deadline', mine.deadline, 'prize', mine.prize,
                                          'took', (select max(e.at) from life_events e where e.user_id = (select id from me) and e.kind = 'took' and e.ref = mine.id),
                                          'step', (select jsonb_build_object('id', m.id, 'title', m.title) from milestones m
                                                    where m.track_id = mine.id and m.done_at is null order by m.sort, m.id limit 1)))
        from mine where mine.status in ('want', 'drafting', 'ready', 'in_progress')), '[]'::jsonb),
    'scenes', coalesce((select jsonb_agg(to_jsonb(s) order by s.at) from life_scenes((select at from since), (select id from me)) s), '[]'::jsonb),
    -- A thing for one day waits until it is done, then leaves the list with that day.
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'days', i.days, 'on', i.on_day) order by i.created_at, i.id)
        from day_items i
       where i.user_id = (select id from me)
         and (i.on_day is null or not exists (select 1 from scenes s where s.item_id = i.id and (s.at at time zone 'Asia/Dushanbe')::date < p_day))), '[]'::jsonb),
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
