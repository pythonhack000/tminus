-- A forwarded message is somebody else's words: it may add to his lists, and it may not change or drop what is there.
-- The mark is kept, since a note can be sorted long after it came.
alter table inbox_notes add column forwarded boolean not null default false;

-- A thing put back gets the times he did it back too.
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
      when 'change' then
        if f ? 'item' then
          f := f || jsonb_build_object('was', (select jsonb_build_object('title', title, 'days', days, 'day', on_day, 'time', at_time) from day_items where id = (f ->> 'item')::uuid and user_id = p_user));
          update day_items set
            title = left(coalesce(f #>> '{set,title}', title), 80),
            days = case when f -> 'set' ? 'days' then (select array_agg(v::smallint) from jsonb_array_elements_text(f #> '{set,days}') v) when f -> 'set' ? 'day' then null else days end,
            on_day = case when f -> 'set' ? 'day' then (f #>> '{set,day}')::date when f -> 'set' ? 'days' then null else on_day end,
            at_time = case when f -> 'set' ? 'time' then (f #>> '{set,time}')::time else at_time end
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
    when 'change' then
      if d.facts ? 'item' then
        update day_items set title = d.facts #>> '{was,title}', on_day = (d.facts #>> '{was,day}')::date, at_time = (d.facts #>> '{was,time}')::time,
               days = (select array_agg(v::smallint) from jsonb_array_elements_text(nullif(d.facts #> '{was,days}', 'null')) v)
         where id = d.ref and user_id = me;
      else update goals set title = d.facts #>> '{was,title}', by_day = (d.facts #>> '{was,day}')::date where id = d.ref and user_id = me; end if;
    when 'drop' then
      if d.facts ? 'item' then
        insert into day_items (id, user_id, title, days, on_day, at_time, created_at, goal_id)
        select w.id, me, w.title, w.days, w.on_day, w.at_time, w.created_at, (select g.id from goals g where g.id = w.goal_id and g.user_id = me)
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
  end case;
  update note_deeds set undone_at = now() where id = d.id;
  return true;
end $$;
