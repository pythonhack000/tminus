-- The atlas was empty while he had two dozen things built: it knew only what he dictated. Now every project he works on
-- in Claude Code is a row of it, and a step says in Russian what exactly to do.

-- 1. t: the step as an order, n: the detail. Written by life-daily from the English title and evidence, null until then.
alter table milestones add column ru jsonb check (jsonb_typeof(ru) = 'object');
alter table tracks add column award_ru text;

create function reword()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.ru is not distinct from old.ru then new.ru := null; end if;
  return new;
end $$;
create trigger milestones_reword before update of title, evidence on milestones
  for each row when (new.title is distinct from old.title or new.evidence is distinct from old.evidence)
  execute function reword();

-- 2. A project is an idea with a folder. Its state comes from the sessions, its status he can change by hand.
alter table ideas
  add column project text,
  add column state text,
  add column blocker text,
  add column live_url text check (live_url ~ '^https?://'),
  add column touched_at timestamptz,
  add constraint ideas_project unique (user_id, project),
  add constraint ideas_project_no_emoji check (not (has_emoji(state) or has_emoji(blocker)));

-- What is already built needs no three yes to be called built.
create or replace function demand_gate()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'building' and (tg_op = 'INSERT' or old.status is distinct from 'building') and new.owners_yes < 3 and new.project is null then
    raise exception 'Talk to at least 3 owners first: % of 3 said yes', new.owners_yes using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Fields that are not sent stay as they are. A status is taken when the project is new: after that it is his.
create function sync_projects(p_user uuid, p_items jsonb)
returns int language sql security definer set search_path = public as $$
  with came as (
    select * from jsonb_to_recordset(p_items)
      as i(project text, title text, pitch text, status idea_status, state text, next text, blocker text, live text, words text[], at timestamptz)
  ), kept as (
    insert into ideas as mine (user_id, project, title, pitch, status, state, next_step, blocker, live_url, words, touched_at)
    select p_user, project, coalesce(title, project), coalesce(pitch, ''), coalesce(status, 'building'), state, next, nullif(blocker, ''), live, coalesce(words, '{}'), coalesce(at, now())
      from came
      -- A folder that holds several projects ('jam.kiosk', 'jam.quiz') is not one itself.
     where exists (select 1 from ideas i where i.user_id = p_user and i.project = came.project)
        or not exists (select 1 from ideas i where i.user_id = p_user and starts_with(i.project, came.project || '.'))
    on conflict (user_id, project) do update set
      title = coalesce((select title from came where project = excluded.project), mine.title),
      pitch = coalesce((select pitch from came where project = excluded.project), mine.pitch),
      state = coalesce(excluded.state, mine.state),
      next_step = coalesce(excluded.next_step, mine.next_step),
      blocker = case when (select blocker from came where project = excluded.project) is null then mine.blocker else excluded.blocker end,
      live_url = coalesce(excluded.live_url, mine.live_url),
      touched_at = greatest(excluded.touched_at, mine.touched_at)
    returning 1
  )
  select count(*)::int from kept;
$$;
revoke execute on function sync_projects(uuid, jsonb) from public, anon, authenticated;
grant execute on function sync_projects(uuid, jsonb) to service_role;

-- 3. The next step is the one whose day comes first, not the one that was written down first.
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
                                          'step', (select jsonb_build_object('id', m.id, 'title', m.title, 'say', m.ru ->> 't') from milestones m
                                                    where m.track_id = mine.id and m.done_at is null order by m.due_at nulls last, m.sort, m.id limit 1)))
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

-- 4. What he did is told back to him in the same words.
create or replace function life_scenes(p_since timestamptz, p_user uuid default null)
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
           'step' as kind, m.done_at as at, mine.title || ': ' || coalesce(m.ru ->> 't', m.title) as title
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
