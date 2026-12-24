-- He tells her everything in one breath, and she puts each thing where it lives: the day, the money, an application, the atlas.
-- What she made of a note is kept beside it, so any of it can be taken back.

-- 1. His own things get an hour, and she rings at it.
alter table day_items
  add column at_time time,
  -- The next moment to ring at. Follows from the days and the hour; «in an hour» moves only this one.
  add column rings_at timestamptz;
grant insert (at_time), update (at_time) on day_items to authenticated;
create index day_items_rings_idx on day_items (rings_at) where rings_at is not null;

create function next_ring(p_days smallint[], p_on date, p_time time, p_after timestamptz)
returns timestamptz language sql stable set search_path = public as $$
  select min(r.at) from (
    select (d.day + p_time) at time zone 'Asia/Dushanbe' as at
      from (select p_on as day where p_days is null
            union all
            select (p_after at time zone 'Asia/Dushanbe')::date + n from generate_series(0, 7) n where p_days is not null) d
     where p_days is null or (extract(isodow from d.day)::int - 1) = any (p_days)
  ) r where r.at > p_after;
$$;

create function day_items_ring()
returns trigger language plpgsql set search_path = public as $$
begin
  new.rings_at := next_ring(new.days, new.on_day, new.at_time, now());
  return new;
end $$;
create trigger day_items_ring before insert or update of days, on_day, at_time on day_items
  for each row execute function day_items_ring();

-- Takes what is due and moves each to its next time, so two runs at one minute cannot both ring.
-- Silent about what is already done today and about anything hours late.
create function life_ring(p_user uuid)
returns table (id uuid, title text, was timestamptz) language sql volatile security invoker set search_path = public as $$
  with due as (
    select i.id, i.rings_at from day_items i where i.user_id = p_user and i.rings_at <= now() for update skip locked
  ), moved as (
    update day_items i set rings_at = next_ring(i.days, i.on_day, i.at_time, now()) from due where i.id = due.id
    returning i.id, i.title, due.rings_at as was
  )
  select m.id, m.title, m.was from moved m
   where m.was > now() - interval '2 hours'
     and not exists (select 1 from scenes s where s.item_id = m.id and (s.at at time zone 'Asia/Dushanbe')::date = (now() at time zone 'Asia/Dushanbe')::date);
$$;
revoke execute on function next_ring(smallint[], date, time, timestamptz), day_items_ring(), life_ring(uuid) from public, anon, authenticated;
grant execute on function next_ring(smallint[], date, time, timestamptz) to authenticated, service_role;
grant execute on function life_ring(uuid) to service_role;

-- 2. What each note became. A note waits until somebody has sorted it: Gemini at once or a little later, Claude on his Mac if Gemini is down.
alter table inbox_notes
  add column photo_path text check (char_length(photo_path) <= 200),
  add column sorted_at timestamptz,
  add column sorted_by text check (sorted_by in ('gemini', 'claude')),
  add column tries smallint not null default 0;
create index inbox_notes_waiting_idx on inbox_notes (user_id, created_at) where sorted_at is null;
alter table inbox_notes drop constraint inbox_notes_routed_by_check;
alter table inbox_notes add constraint inbox_notes_routed_by_check check (routed_by in ('word', 'thread', 'manual', 'week', 'sense'));

create table note_deeds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  note_id uuid not null references inbox_notes on delete cascade,
  kind text not null check (kind in ('task', 'done', 'step', 'income', 'invest', 'idea', 'post')),
  -- The row it made or closed.
  ref uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  -- The day, the hour, the sum, whose step it is.
  facts jsonb not null default '{}',
  created_at timestamptz not null default clock_timestamp(),
  undone_at timestamptz
);
create index note_deeds_note_idx on note_deeds (note_id);
create index note_deeds_user_idx on note_deeds (user_id, created_at desc);
alter table note_deeds enable row level security;
revoke all on note_deeds from anon, authenticated;
grant select on note_deeds to authenticated;
grant all on note_deeds to service_role;
create policy note_deeds_own on note_deeds for select to authenticated using (user_id = (select auth.uid()));

-- Does everything one note asks for, or nothing. Null when somebody has sorted it already.
create function tell_note(p_user uuid, p_note uuid, p_by text, p_deeds jsonb)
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
        insert into day_items (user_id, title, days, on_day, at_time)
        values (p_user, left(d.title, 80), (select array_agg(v::smallint) from jsonb_array_elements_text(f -> 'days') v), (f ->> 'day')::date, (f ->> 'time')::time)
        returning id into made;
      when 'done' then
        if f ? 'step' then
          update milestones set done_at = now(), source = 'manual'
           where id = (f ->> 'step')::uuid and user_id = p_user and done_at is null returning id into made;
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
        insert into investments (user_id, kind, title, amount, currency, qty, price)
        values (p_user, f ->> 'what', left(d.title, 120), (f ->> 'amount')::numeric, f ->> 'currency', (f ->> 'qty')::numeric,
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
revoke execute on function tell_note(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function tell_note(uuid, uuid, text, jsonb) to service_role;

-- Takes one of them back. False when it was taken back before, or has grown too much to vanish: an idea with other notes or an application.
create function untell(p_deed uuid, p_user uuid default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  me uuid := coalesce(auth.uid(), p_user);
  d note_deeds;
begin
  select * into d from note_deeds where id = p_deed and user_id = me and undone_at is null for update;
  if not found then return false; end if;
  case d.kind
    when 'task' then delete from day_items where id = d.ref and user_id = me;
    when 'done' then
      if d.facts ? 'step' then update milestones set done_at = null where id = d.ref and user_id = me;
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
revoke execute on function untell(uuid, uuid) from public, anon;
grant execute on function untell(uuid, uuid) to authenticated, service_role;

-- 3. The board knows the hour, and a thing she put on the list is not counted as a thought.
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
      select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'days', i.days, 'on', i.on_day, 'time', to_char(i.at_time, 'HH24:MI')) order by i.created_at, i.id)
        from day_items i
       where i.user_id = (select id from me)
         and (i.on_day is null or not exists (select 1 from scenes s where s.item_id = i.id and (s.at at time zone 'Asia/Dushanbe')::date < p_day))), '[]'::jsonb),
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
  select 'idea', n.created_at, left(n.body, 160), null, null
    from inbox_notes n where n.user_id = (select id from me) and n.transcribed and n.created_at >= p_since
     -- A workout or a payment told by voice is not a thought.
     and (not exists (select 1 from note_deeds d where d.note_id = n.id and d.undone_at is null)
       or exists (select 1 from note_deeds d where d.note_id = n.id and d.undone_at is null and d.kind = 'idea'))
  union all
  select s.kind, s.at, left(s.note, 160), null, s.item_id
    from scenes s where s.user_id = (select id from me) and s.at >= p_since;
$$;

-- 4. Photos from the app, kept like the voice notes. He sees his own again beside the note.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy photos_upload_own on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_see_own on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 5. Looked at every minute; the function is called only when something is due. The log of these looks is kept for a day.
select cron.schedule('life-ring', '* * * * *',
  $$select public.call_edge('life-daily?run=ring') where exists (select 1 from public.day_items where rings_at <= now())$$);
-- A note nobody could sort is tried again: a few times soon after, and once more in the evening, while Claude on his Mac may take it first.
select cron.schedule('life-sort', '*/10 * * * *',
  $$select public.call_edge('life-daily?run=sort') where exists (select 1 from public.inbox_notes where sorted_at is null
      and created_at < now() - interval '3 minutes' and (tries < 6 or extract(hour from now() at time zone 'Asia/Dushanbe') = 21))$$);
select cron.schedule('life-ring-log', '40 20 * * *',
  $$delete from cron.job_run_details d using cron.job j where j.jobid = d.jobid and j.jobname = 'life-ring' and d.start_time < now() - interval '1 day'$$);
