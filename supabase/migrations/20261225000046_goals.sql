-- What he wants, with the day he wants it by, and the things for the day that lead there. Until now she knew one goal, the money.

create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  by_day date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index goals_user_idx on goals (user_id);
alter table goals enable row level security;
revoke all on goals from anon, authenticated;
grant select, delete on goals to authenticated;
grant insert (id, title, by_day), update (id, title, by_day, done_at) on goals to authenticated;
grant all on goals to service_role;
create policy goals_own on goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table day_items add column goal_id uuid references goals on delete set null;
create index day_items_goal_idx on day_items (goal_id) where goal_id is not null;
grant insert (goal_id), update (goal_id) on day_items to authenticated;
-- A foreign key does not look at row security, so the goal has to be his own as well.
drop policy day_items_own on day_items;
create policy day_items_own on day_items for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (goal_id is null or exists (select 1 from goals g where g.id = goal_id and g.user_id = (select auth.uid()))));

alter table note_deeds drop constraint note_deeds_kind_check;
alter table note_deeds add constraint note_deeds_kind_check check (kind in ('task', 'done', 'step', 'goal', 'plan', 'income', 'invest', 'idea', 'post'));

create or replace function tell_note(p_user uuid, p_note uuid, p_by text, p_deeds jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  d record;
  f jsonb;
  made uuid;
  today date := (now() at time zone 'Asia/Dushanbe')::date;
begin
  update inbox_notes set sorted_at = now(), sorted_by = p_by where id = p_note and user_id = p_user and sorted_at is null;
  if not found then return null; end if;
  for d in select x.kind, x.title, coalesce(x.facts, '{}') as facts from jsonb_to_recordset(p_deeds) as x(kind text, title text, facts jsonb) loop
    f := d.facts;
    made := null;
    case d.kind
      when 'task' then
        insert into day_items (user_id, title, days, on_day, at_time, goal_id)
        values (p_user, left(d.title, 80), (select array_agg(v::smallint) from jsonb_array_elements_text(f -> 'days') v), (f ->> 'day')::date, (f ->> 'time')::time,
                -- The goal may be one he named in this very note: goals come first in p_deeds.
                coalesce((select g.id from goals g where g.id = (f ->> 'goal')::uuid and g.user_id = p_user),
                         (select n.ref from note_deeds n join goals g on g.id = n.ref where n.note_id = p_note and n.kind = 'goal' and n.title = f ->> 'toward' limit 1)))
        returning id into made;
      when 'goal' then
        if f ? 'amount' then
          insert into life_settings (user_id) values (p_user) on conflict do nothing;
          f := f || jsonb_build_object('was', (select jsonb_build_object('amount', goal_amount, 'currency', goal_currency, 'by', goal_by) from life_settings where user_id = p_user));
          update life_settings set goal_amount = (f ->> 'amount')::numeric, goal_currency = f ->> 'currency', goal_by = coalesce((f ->> 'day')::date, goal_by)
           where user_id = p_user returning user_id into made;
        else
          insert into goals (user_id, title, by_day) values (p_user, left(d.title, 80), (f ->> 'day')::date) returning id into made;
        end if;
      when 'plan' then
        insert into life_settings (user_id) values (p_user) on conflict do nothing;
        update life_settings set week_plan = jsonb_set(coalesce(week_plan, f -> 'base'), array[f ->> 'area'], f -> 'n')
         where user_id = p_user returning user_id into made;
        f := f - 'base';
      when 'done' then
        if f ? 'step' then
          update milestones set done_at = now(), source = 'manual'
           where id = (f ->> 'step')::uuid and user_id = p_user and done_at is null returning id into made;
        elsif f ? 'goal' then
          update goals set done_at = now() where id = (f ->> 'goal')::uuid and user_id = p_user and done_at is null returning id into made;
        elsif f ? 'item' then
          insert into scenes (user_id, kind, note, item_id)
          select p_user, 'own', left(i.title, 300), i.id from day_items i where i.id = (f ->> 'item')::uuid and i.user_id = p_user
          on conflict do nothing returning id into made;
        else
          insert into scenes (user_id, kind)
          select p_user, f ->> 'habit'
           where not exists (select 1 from scenes s where s.user_id = p_user and s.kind = f ->> 'habit' and (s.at at time zone 'Asia/Dushanbe')::date = today)
          returning id into made;
        end if;
      when 'step' then
        insert into milestones (user_id, track_id, title, due_at, sort, source, ru)
        select p_user, t.id, d.title, ((f ->> 'day')::date + time '23:59') at time zone 'Asia/Dushanbe',
               coalesce((select max(m.sort) + 1 from milestones m where m.track_id = t.id), 0), 'manual', jsonb_build_object('t', d.title)
          from tracks t where t.id = (f ->> 'track')::uuid and t.user_id = p_user
        returning id into made;
      when 'income' then
        insert into incomes (user_id, kind, title, amount, currency, received_on)
        values (p_user, f ->> 'from', left(d.title, 120), (f ->> 'amount')::numeric, f ->> 'currency', coalesce((f ->> 'day')::date, today))
        returning id into made;
      when 'invest' then
        insert into investments (user_id, kind, title, amount, currency, source, qty, price)
        values (p_user, f ->> 'what', left(d.title, 120), (f ->> 'amount')::numeric, f ->> 'currency', coalesce(f ->> 'source', 'own'), (f ->> 'qty')::numeric,
                (f ->> 'amount')::numeric / (f ->> 'qty')::numeric)
        returning id into made;
      when 'idea' then
        insert into ideas (user_id, origin, status, title, pitch)
        values (p_user, 'owner', 'spark', left(d.title, 120), coalesce(f ->> 'pitch', '')) returning id into made;
        update inbox_notes set idea_id = made, routed_by = 'sense', project = left(d.title, 80) where id = p_note and idea_id is null;
      when 'post' then
        insert into post_drafts (user_id, body) values (p_user, f ->> 'text') returning id into made;
    end case;
    if made is not null then
      insert into note_deeds (user_id, note_id, kind, ref, title, facts) values (p_user, p_note, d.kind, made, left(d.title, 160), f);
    end if;
  end loop;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'ref', n.ref, 'title', n.title, 'facts', n.facts, 'undone', false)
                                    order by n.created_at), '[]'::jsonb) from note_deeds n where n.note_id = p_note);
end $$;

create or replace function untell(p_deed uuid, p_user uuid default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  me uuid := coalesce(auth.uid(), p_user);
  d note_deeds;
begin
  select * into d from note_deeds where id = p_deed and user_id = me and undone_at is null for update;
  if not found then return false; end if;
  case d.kind
    when 'task' then delete from day_items where id = d.ref and user_id = me;
    when 'goal' then
      if d.facts ? 'amount' then
        update life_settings set goal_amount = (d.facts #>> '{was,amount}')::numeric, goal_currency = d.facts #>> '{was,currency}', goal_by = (d.facts #>> '{was,by}')::date
         where user_id = me;
      else delete from goals where id = d.ref and user_id = me; end if;
    when 'plan' then update life_settings set week_plan = jsonb_set(week_plan, array[d.facts ->> 'area'], d.facts -> 'was') where user_id = me;
    when 'done' then
      if d.facts ? 'step' then update milestones set done_at = null where id = d.ref and user_id = me;
      elsif d.facts ? 'goal' then update goals set done_at = null where id = d.ref and user_id = me;
      else delete from scenes where id = d.ref and user_id = me; end if;
    when 'step' then delete from milestones where id = d.ref and user_id = me;
    when 'income' then delete from incomes where id = d.ref and user_id = me;
    when 'invest' then delete from investments where id = d.ref and user_id = me;
    when 'idea' then
      if exists (select 1 from ideas i where i.id = d.ref and (i.opportunity_id is not null or i.status <> 'spark'))
        or exists (select 1 from inbox_notes n where n.idea_id = d.ref and n.id <> d.note_id) then return false; end if;
      delete from ideas where id = d.ref and user_id = me;
    when 'post' then delete from post_drafts where id = d.ref and user_id = me;
  end case;
  update note_deeds set undone_at = now() where id = d.id;
  return true;
end $$;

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
      select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'days', i.days, 'on', i.on_day, 'time', to_char(i.at_time, 'HH24:MI'), 'goal', i.goal_id) order by i.created_at, i.id)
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
    'prayed', (select count(*) from day_marks where user_id = (select id from me) and day = p_day),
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
  select 'won', g.done_at, g.title, null, null from goals g where g.user_id = (select id from me) and g.done_at >= p_since
  union all
  select 'idea', n.created_at, left(n.body, 160), null, null
    from inbox_notes n where n.user_id = (select id from me) and n.transcribed and n.created_at >= p_since
     -- A workout or a payment told by voice is not a thought.
     and (not exists (select 1 from note_deeds d where d.note_id = n.id and d.undone_at is null)
       or exists (select 1 from note_deeds d where d.note_id = n.id and d.undone_at is null and d.kind = 'idea'))
  union all
  select s.kind, s.at, left(s.note, 160), null, s.item_id
    from scenes s where s.user_id = (select id from me) and s.at >= p_since;
$$;
