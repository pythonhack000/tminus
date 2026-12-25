-- Everything he has can be changed by a word. A note names the row, what kind of thing it is and what changes in it;
-- the row as it was stays in the note, so any of it can be put back.
alter table note_deeds drop constraint note_deeds_kind_check;
alter table note_deeds add constraint note_deeds_kind_check
  check (kind in ('task', 'done', 'step', 'goal', 'plan', 'change', 'drop', 'income', 'invest', 'idea', 'post', 'drill', 'pray', 'stage', 'set'));

-- The kinds of things a word can reach, and what of them it may touch.
create function life_reach(p_what text, out tbl text, out cols text[])
language sql immutable set search_path = public as $$
  select r.tbl, r.cols from (values
    ('income', 'incomes', array['title', 'amount', 'currency', 'received_on', 'arrived', 'paid']),
    ('invest', 'investments', array['title', 'amount', 'currency', 'qty', 'price']),
    ('post', 'post_drafts', array['body', 'on_day', 'status']),
    ('step', 'milestones', array['title', 'ru', 'due_at', 'done_at', 'source']),
    ('idea', 'ideas', array['title', 'pitch', 'status']),
    ('drill', 'drills', array['words']),
    ('scene', 'scenes', array['note']),
    ('settings', 'life_settings', array['theme', 'voice', 'usd_rate', 'rub_rate', 'eur_rate'])
  ) r(what, tbl, cols) where r.what = p_what $$;

-- Writes the columns it is given and answers what stood in them; null when there is no such row of his or nothing to write.
create function life_put(p_user uuid, p_what text, p_id uuid, p_set jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare
  r record;
  names text;
  was jsonb;
  key text := case when p_what = 'settings' then 'user_id' else 'id' end;
begin
  select * into r from life_reach(p_what);
  select string_agg(quote_ident(k), ', ') into names from jsonb_object_keys(p_set) k where k = any (r.cols);
  if r.tbl is null or names is null then return null; end if;
  execute format('select (select jsonb_object_agg(c.key, c.value) from jsonb_each(to_jsonb(t)) c where $3 ? c.key) from %I t where t.%I = $1 and t.user_id = $2 for update', r.tbl, key)
    into was using p_id, p_user, p_set;
  if was is null then return null; end if;
  execute format('update %1$I t set (%2$s) = (select %2$s from jsonb_populate_record(null::%1$I, $3)) where t.%3$I = $1 and t.user_id = $2', r.tbl, names, key)
    using p_id, p_user, p_set;
  return was;
end $$;

-- Takes a row out and answers it whole.
create function life_cut(p_user uuid, p_what text, p_id uuid)
returns jsonb language plpgsql set search_path = public as $$
declare
  r record;
  was jsonb;
begin
  select * into r from life_reach(p_what);
  if r.tbl is null or p_what = 'settings' then return null; end if;
  execute format('delete from %I t where t.id = $1 and t.user_id = $2 returning to_jsonb(t)', r.tbl) into was using p_id, p_user;
  return was;
end $$;

create function life_back(p_what text, p_was jsonb)
returns void language plpgsql set search_path = public as $$
declare
  r record;
begin
  select * into r from life_reach(p_what);
  execute format('insert into %1$I select * from jsonb_populate_record(null::%1$I, $1)', r.tbl) using p_was;
end $$;

revoke all on function life_reach(text), life_put(uuid, text, uuid, jsonb), life_cut(uuid, text, uuid), life_back(text, jsonb) from public, anon, authenticated;
grant execute on function life_reach(text), life_put(uuid, text, uuid, jsonb), life_cut(uuid, text, uuid), life_back(text, jsonb) to service_role;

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
    begin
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
          if f ? 'row' then
            f := f || jsonb_build_object('was', life_put(p_user, f ->> 'what', (f ->> 'row')::uuid, f -> 'cols'));
            if f -> 'was' <> 'null' then made := (f ->> 'row')::uuid; end if;
          elsif f ? 'item' then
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
          if f ? 'row' then
            f := f || jsonb_build_object('was', life_cut(p_user, f ->> 'what', (f ->> 'row')::uuid));
            if f -> 'was' <> 'null' then made := (f ->> 'row')::uuid; end if;
          elsif f ? 'item' then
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
        when 'pray' then
          if (f ->> 'on')::boolean then
            with put as (
              insert into day_marks (user_id, day, what) select p_user, (f ->> 'day')::date, w from jsonb_array_elements_text(f -> 'which') w
              on conflict do nothing returning what)
            select f || jsonb_build_object('moved', coalesce(jsonb_agg(what), '[]')) into f from put;
          else
            with cut as (delete from day_marks where user_id = p_user and day = (f ->> 'day')::date and f -> 'which' ? what returning what)
            select f || jsonb_build_object('moved', coalesce(jsonb_agg(what), '[]')) into f from cut;
          end if;
          if jsonb_array_length(f -> 'moved') > 0 then made := p_user; end if;
        when 'stage' then
          select f || jsonb_build_object('was', jsonb_build_object('status', t.status, 'applied_at', t.applied_at, 'closed_at', t.closed_at, 'prize_won_usd', t.prize_won_usd, 'loss_reason', t.loss_reason,
                   'steps', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'done_at', m.done_at)), '[]') from milestones m where m.track_id = t.id))), t.id
            into f, made from tracks t where t.id = (f ->> 'track')::uuid and t.user_id = p_user;
          if made is not null and f ->> 'to' = 'skip' then
            update tracks set status = 'skip', updated_at = now() where id = made;
          elsif made is not null then
            -- What won or lost had been sent before that, whether he said so or not.
            if f ->> 'to' in ('won', 'lost') and f #>> '{was,status}' not in ('submitted', 'accepted', 'rejected') then perform life_track_move(made, 'submitted'); end if;
            perform life_track_move(made, f ->> 'to', p_prize_usd => (f ->> 'usd')::numeric);
          end if;
        when 'set' then
          insert into life_settings (user_id) values (p_user) on conflict do nothing;
          f := f || jsonb_build_object('was', life_put(p_user, 'settings', p_user, jsonb_build_object(f ->> 'what', f -> 'to')) -> (f ->> 'what'));
          made := p_user;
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
    exception when check_violation or raise_exception then
      -- One thing that cannot be so does not take the rest of the note with it.
      raise warning 'tell_note: % refused: %', d.kind, sqlerrm;
      made := null;
    end;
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
      if d.facts ? 'row' then perform life_put(me, d.facts ->> 'what', d.ref, d.facts -> 'was');
      elsif d.facts ? 'item' then
        update day_items set title = d.facts #>> '{was,title}', on_day = (d.facts #>> '{was,day}')::date, at_time = (d.facts #>> '{was,time}')::time,
               part = case when d.facts -> 'was' ? 'part' then d.facts #>> '{was,part}' else part end,
               minutes = case when d.facts -> 'was' ? 'min' then (d.facts #>> '{was,min}')::smallint else minutes end,
               days = (select array_agg(v::smallint) from jsonb_array_elements_text(nullif(d.facts #> '{was,days}', 'null')) v)
         where id = d.ref and user_id = me;
      else update goals set title = d.facts #>> '{was,title}', by_day = (d.facts #>> '{was,day}')::date where id = d.ref and user_id = me; end if;
    when 'drop' then
      if d.facts ? 'row' then perform life_back(d.facts ->> 'what', d.facts -> 'was');
      elsif d.facts ? 'item' then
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
    when 'pray' then
      if (d.facts ->> 'on')::boolean then
        delete from day_marks where user_id = me and day = (d.facts ->> 'day')::date and d.facts -> 'moved' ? what;
      else
        insert into day_marks (user_id, day, what) select me, (d.facts ->> 'day')::date, w from jsonb_array_elements_text(d.facts -> 'moved') w on conflict do nothing;
      end if;
    when 'stage' then
      -- Money that came in for the win is not taken back by a word.
      if exists (select 1 from incomes i where i.track_id = d.ref and i.kind = 'prize' and (i.arrived or i.paid > 0)) then return false; end if;
      update tracks t set status = w.status, applied_at = w.applied_at, closed_at = w.closed_at, prize_won_usd = w.prize_won_usd, loss_reason = w.loss_reason, updated_at = now()
        from jsonb_populate_record(null::tracks, d.facts -> 'was') w where t.id = d.ref and t.user_id = me;
      update milestones m set done_at = s.done_at from jsonb_to_recordset(d.facts #> '{was,steps}') as s(id uuid, done_at timestamptz)
       where m.id = s.id and m.user_id = me and m.done_at is distinct from s.done_at;
    when 'set' then perform life_put(me, 'settings', me, jsonb_build_object(d.facts ->> 'what', d.facts -> 'was'));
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
