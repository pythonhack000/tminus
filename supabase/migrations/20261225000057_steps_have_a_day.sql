-- A step of an application has a day and a length, so it stands in his day by itself among the other things.
alter table milestones add column minutes smallint check (minutes between 0 and 600);

create function step_card(m milestones) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', m.id, 'title', m.title, 'say', m.ru ->> 't', 'on', (m.due_at at time zone 'Asia/Dushanbe')::date, 'min', m.minutes) $$;
revoke all on function step_card(milestones) from public, anon;
grant execute on function step_card(milestones) to authenticated, service_role;

create or replace function life_reach(p_what text, out tbl text, out cols text[])
language sql immutable set search_path = public as $$
  select r.tbl, r.cols from (values
    ('income', 'incomes', array['title', 'amount', 'currency', 'received_on', 'arrived', 'paid']),
    ('invest', 'investments', array['title', 'amount', 'currency', 'qty', 'price']),
    ('post', 'post_drafts', array['body', 'on_day', 'status']),
    ('step', 'milestones', array['title', 'ru', 'due_at', 'done_at', 'source', 'minutes']),
    ('idea', 'ideas', array['title', 'pitch', 'status']),
    ('drill', 'drills', array['words']),
    ('scene', 'scenes', array['note']),
    ('settings', 'life_settings', array['theme', 'voice', 'usd_rate', 'rub_rate', 'eur_rate'])
  ) r(what, tbl, cols) where r.what = p_what $$;

CREATE OR REPLACE FUNCTION public.move_board(p_day date, p_user uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $$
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
                                          'step', (select step_card(m) from milestones m
                                                    where m.track_id = mine.id and m.done_at is null order by m.due_at nulls last, m.sort, m.id limit 1),
                                          -- Every step whose day has come, not only the next one.
                                          'due', (select coalesce(jsonb_agg(step_card(m) order by m.due_at, m.sort, m.id), '[]') from milestones m
                                                   where m.track_id = mine.id and m.done_at is null and (m.due_at at time zone 'Asia/Dushanbe')::date <= p_day)))
        from mine where mine.status in ('want', 'drafting', 'ready', 'in_progress')), '[]'::jsonb),
    'scenes', coalesce((select jsonb_agg(to_jsonb(s) order by s.at) from life_scenes((select at from since), (select id from me)) s), '[]'::jsonb),
    -- A thing for one day waits until it is done, then leaves the list with that day.
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'days', i.days, 'on', i.on_day, 'time', to_char(i.at_time, 'HH24:MI'), 'goal', i.goal_id, 'part', i.part, 'min', i.minutes) order by i.created_at, i.id)
        from day_items i
       where i.user_id = (select id from me)
         and (i.on_day is null or not exists (select 1 from scenes s where s.item_id = i.id and (s.at at time zone 'Asia/Dushanbe')::date < p_day))), '[]'::jsonb),
    -- One he reached stays until the end of that day; the nearest date first.
    'goals', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'title', g.title, 'by', g.by_day, 'at', g.done_at,
                                          'done', (select count(*) from scenes s join day_items i on i.id = s.item_id where i.goal_id = g.id)) order by g.by_day nulls last, g.created_at)
        from goals g where g.user_id = (select id from me)
         and (g.done_at is null or (g.done_at at time zone 'Asia/Dushanbe')::date >= p_day)), '[]'::jsonb),
    'skips', coalesce((select jsonb_agg(key) from move_skips where user_id = (select id from me) and day = p_day), '[]'::jsonb),
    'prayed', (select count(*) from day_marks where user_id = (select id from me) and day = p_day and what not like '%+'),
    -- Which of them, and after which he did his set: 'asr', 'asr+'.
    'marks', coalesce((select jsonb_agg(what order by what) from day_marks where user_id = (select id from me) and day = p_day), '[]'::jsonb),
    -- What he trained this week, what he means to do on a day, and the last word on how it goes from now on.
    'drills', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'spot', d.spot, 'words', d.words, 'done', d.done, 'on', d.on_day) order by d.created_at)
        from drills d
       where d.user_id = (select id from me)
         and (d.on_day > p_day - 7 or (d.on_day is null and not exists (
           select 1 from drills n where n.user_id = d.user_id and n.spot = d.spot and n.on_day is null and n.created_at > d.created_at)))), '[]'::jsonb),
    'filmed', exists (select 1 from scenes where user_id = (select id from me) and kind = 'film'),
    -- Money that really came in; a prize paid in parts counts by what was paid.
    'cash', coalesce((
      select jsonb_agg(jsonb_build_object('sum', case when arrived then amount else paid end, 'currency', currency, 'day', received_on))
        from incomes where user_id = (select id from me) and (arrived or paid > 0)), '[]'::jsonb),
    'goal', (select jsonb_build_object('sum', goal_amount, 'currency', goal_currency, 'by', goal_by, 'usd', usd_rate, 'rub', rub_rate, 'eur', eur_rate)
               from life_settings where user_id = (select id from me)),
    'plan', (select week_plan from life_settings where user_id = (select id from me)),
    'voice', coalesce((select voice from life_settings where user_id = (select id from me)), 'loud'));
$$
;
