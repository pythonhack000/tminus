-- The atlas reads in Russian too: each idea keeps a Russian copy of its text next to the English one.
-- Keys: title, pitch, niche, edge, next_step, signal, adaptation, fit. Missing keys fall back to English.
alter table ideas add column ru jsonb not null default '{}'::jsonb;
alter table ideas add constraint ideas_ru_is_object check (jsonb_typeof(ru) = 'object');

-- Taking a starter copies its Russian text as well.
create or replace function take_starter(p_starter uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  who uuid := (select auth.uid());
  starter ideas;
  idea_id uuid;
  opp_id uuid;
  v_track uuid;
  first_due timestamptz :=
    (date_trunc('day', (now() + interval '7 days') at time zone 'Asia/Dushanbe') + interval '18 hours') at time zone 'Asia/Dushanbe';
begin
  if who is null then raise exception 'no user'; end if;
  select * into starter from ideas where id = p_starter and user_id is null;
  if starter.id is null then raise exception 'starter not found'; end if;

  -- A second tap returns the idea already taken.
  select id into idea_id from ideas where user_id = who and from_starter = p_starter limit 1;
  if idea_id is not null then return idea_id; end if;

  insert into ideas (user_id, origin, status, title, pitch, niche, edge, next_step, signal, source_name, source_url, from_starter, ru)
  values (who, 'owner', 'spark', starter.title, starter.pitch, starter.niche, starter.edge, starter.next_step,
          starter.signal, starter.source_name, starter.source_url, p_starter, starter.ru)
  returning id into idea_id;

  -- No deadline on the opportunity itself: the dated step carries the reminders.
  insert into opportunities (kind, title, url, summary, mode, apply_deadline, source, status)
  values ('product', starter.title, 'https://pythonhack000.github.io/tminus/#/ideas/' || idea_id,
          nullif(starter.pitch, ''), 'online', null, 'idea', 'open')
  returning id into opp_id;
  insert into tracks (user_id, opportunity_id, status, next_step)
  values (who, opp_id, 'in_progress', starter.next_step)
  returning id into v_track;
  insert into milestones (user_id, track_id, title, due_at, sort, source)
  values (who, v_track, coalesce(nullif(btrim(starter.next_step), ''), 'Write down the first concrete step'), first_due, 0, 'rules');

  update ideas set opportunity_id = opp_id where id = idea_id;
  return idea_id;
end $$;
revoke execute on function take_starter(uuid) from public, anon;
grant execute on function take_starter(uuid) to authenticated;
