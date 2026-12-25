-- What he trained and what he means to, in his own words: he says it in a note, and it stands in his day.
create table drills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- After which prayer, after any of them, or at the workout.
  spot text not null check (spot in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'all', 'body')),
  words text not null check (char_length(words) between 1 and 160),
  -- Done on that day, or meant: for one day, and with no day from now on.
  done boolean not null default false,
  on_day date,
  -- Two of them can come of one note, and the later one holds.
  created_at timestamptz not null default clock_timestamp(),
  check (not done or on_day is not null)
);
create index drills_user_idx on drills (user_id, created_at desc);
alter table drills enable row level security;
revoke all on drills from anon, authenticated;
grant select, delete on drills to authenticated;
grant insert (id, spot, words, done, on_day) on drills to authenticated;
grant all on drills to service_role;
create policy drills_own on drills for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table note_deeds drop constraint note_deeds_kind_check;
alter table note_deeds add constraint note_deeds_kind_check
  check (kind in ('task', 'done', 'step', 'goal', 'plan', 'change', 'drop', 'income', 'invest', 'idea', 'post', 'drill'));

create or replace function public.move_board(p_day date, p_user uuid DEFAULT NULL::uuid)
 returns jsonb
 language sql
 stable
 set search_path = public
as $$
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
$$;

create or replace function public.tell_note(p_user uuid, p_note uuid, p_by text, p_deeds jsonb)
 returns jsonb
 language plpgsql
 set search_path = public
as $$
declare
  d record;
  f jsonb;
  made uuid;
  closed uuid;
  today date := (now() at time zone 'Asia/Dushanbe')::date;
begin
  update inbox_notes set sorted_at = now(), sorted_by = p_by where id = p_note and user_id = p_user and sorted_at is null;
  if not found then return null; end if;
  for d in select x.kind, x.title, coalesce(x.facts, '{}') as facts from jsonb_to_recordset(p_deeds) as x(kind text, title text, facts jsonb) loop
    f := d.facts;
    made := null;
    case d.kind
      when 'task' then
        insert into day_items (user_id, title, days, on_day, at_time, part, minutes, goal_id)
        values (p_user, left(d.title, 80), (select array_agg(v::smallint) from jsonb_array_elements_text(f -> 'days') v), (f ->> 'day')::date, (f ->> 'time')::time,
                f ->> 'part', (f ->> 'min')::smallint,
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
      when 'change' then
        if f ? 'item' then
          f := f || jsonb_build_object('was', (select jsonb_build_object('title', title, 'days', days, 'day', on_day, 'time', at_time, 'part', part, 'min', minutes) from day_items where id = (f ->> 'item')::uuid and user_id = p_user));
          update day_items set
            title = left(coalesce(f #>> '{set,title}', title), 80),
            days = case when f -> 'set' ? 'days' then (select array_agg(v::smallint) from jsonb_array_elements_text(f #> '{set,days}') v) when f -> 'set' ? 'day' then null else days end,
            on_day = case when f -> 'set' ? 'day' then (f #>> '{set,day}')::date when f -> 'set' ? 'days' then null else on_day end,
            at_time = case when f -> 'set' ? 'time' then (f #>> '{set,time}')::time else at_time end,
            part = case when f -> 'set' ? 'part' then f #>> '{set,part}' else part end,
            minutes = case when f -> 'set' ? 'min' then (f #>> '{set,min}')::smallint else minutes end
           where id = (f ->> 'item')::uuid and user_id = p_user returning id into made;
        else
          f := f || jsonb_build_object('was', (select jsonb_build_object('title', title, 'day', by_day) from goals where id = (f ->> 'goal')::uuid and user_id = p_user));
          update goals set title = left(coalesce(f #>> '{set,title}', title), 80), by_day = coalesce((f #>> '{set,day}')::date, by_day)
           where id = (f ->> 'goal')::uuid and user_id = p_user returning id into made;
        end if;
      when 'drop' then
        -- The row is kept in the note, so it can be put back.
        if f ? 'item' then
          f := f || jsonb_build_object('was', (select to_jsonb(i) || jsonb_build_object('scenes', (select coalesce(jsonb_agg(s.id), '[]') from scenes s where s.item_id = i.id)) from day_items i where i.id = (f ->> 'item')::uuid and i.user_id = p_user));
          delete from day_items where id = (f ->> 'item')::uuid and user_id = p_user returning id into made;
        else
          f := f || jsonb_build_object('was', (select to_jsonb(g) || jsonb_build_object('led', (select coalesce(jsonb_agg(i.id), '[]') from day_items i where i.goal_id = g.id))
                                                 from goals g where g.id = (f ->> 'goal')::uuid and g.user_id = p_user));
          delete from goals where id = (f ->> 'goal')::uuid and user_id = p_user returning id into made;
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
      when 'drill' then
        insert into drills (user_id, spot, words, done, on_day)
        values (p_user, f ->> 'spot', left(d.title, 160), coalesce((f ->> 'done')::boolean, false), (f ->> 'day')::date) returning id into made;
        -- What he did is ticked too, and the note remembers whether it was this note that ticked it.
        if f ->> 'spot' = 'body' and (f ->> 'done')::boolean and (f ->> 'day')::date = today then
          insert into scenes (user_id, kind, note)
          select p_user, 'body', left(d.title, 160)
           where not exists (select 1 from scenes s where s.user_id = p_user and s.kind = 'body' and (s.at at time zone 'Asia/Dushanbe')::date = today)
          returning id into closed;
          f := f || jsonb_build_object('scene', closed);
        elsif f ->> 'spot' <> 'body' and (f ->> 'done')::boolean then
          insert into day_marks (user_id, day, what) values (p_user, (f ->> 'day')::date, (f ->> 'spot') || '+') on conflict do nothing;
          f := f || jsonb_build_object('marked', found);
        end if;
    end case;
    if made is not null then
      insert into note_deeds (user_id, note_id, kind, ref, title, facts) values (p_user, p_note, d.kind, made, left(d.title, 160), f);
    end if;
  end loop;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'ref', n.ref, 'title', n.title, 'facts', n.facts, 'undone', false)
                                    order by n.created_at), '[]'::jsonb) from note_deeds n where n.note_id = p_note);
end $$;

create or replace function public.untell(p_deed uuid, p_user uuid DEFAULT NULL::uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path = public
as $$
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
    when 'change' then
      if d.facts ? 'item' then
        update day_items set title = d.facts #>> '{was,title}', on_day = (d.facts #>> '{was,day}')::date, at_time = (d.facts #>> '{was,time}')::time,
               part = case when d.facts -> 'was' ? 'part' then d.facts #>> '{was,part}' else part end,
               minutes = case when d.facts -> 'was' ? 'min' then (d.facts #>> '{was,min}')::smallint else minutes end,
               days = (select array_agg(v::smallint) from jsonb_array_elements_text(nullif(d.facts #> '{was,days}', 'null')) v)
         where id = d.ref and user_id = me;
      else update goals set title = d.facts #>> '{was,title}', by_day = (d.facts #>> '{was,day}')::date where id = d.ref and user_id = me; end if;
    when 'drop' then
      if d.facts ? 'item' then
        insert into day_items (id, user_id, title, days, on_day, at_time, part, minutes, created_at, goal_id)
        select w.id, me, w.title, w.days, w.on_day, w.at_time, w.part, w.minutes, w.created_at, (select g.id from goals g where g.id = w.goal_id and g.user_id = me)
          from jsonb_populate_record(null::day_items, d.facts -> 'was') w;
        update scenes set item_id = d.ref where user_id = me and item_id is null and d.facts #> '{was,scenes}' ? id::text;
      else
        insert into goals (id, user_id, title, by_day, done_at, created_at)
        select w.id, me, w.title, w.by_day, w.done_at, w.created_at from jsonb_populate_record(null::goals, d.facts -> 'was') w;
        update day_items set goal_id = d.ref where user_id = me and goal_id is null and d.facts #> '{was,led}' ? id::text;
      end if;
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
    when 'drill' then
      delete from drills where id = d.ref and user_id = me;
      delete from scenes where id = (d.facts ->> 'scene')::uuid and user_id = me;
      if (d.facts ->> 'marked')::boolean then
        delete from day_marks where user_id = me and day = (d.facts ->> 'day')::date and what = (d.facts ->> 'spot') || '+';
      end if;
  end case;
  update note_deeds set undone_at = now() where id = d.id;
  return true;
end $$;
