-- Taking a starter puts it to work at once: the idea is copied into his atlas with a product track whose first step
-- (the starter's first_step) is due in a week at 18:00 Dushanbe, so the bot reminds about it like any other step.
-- A product track is always a T-minus track; when he later starts building, the build steps join the same track.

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

  insert into ideas (user_id, origin, status, title, pitch, niche, edge, next_step, signal, source_name, source_url, from_starter)
  values (who, 'owner', 'spark', starter.title, starter.pitch, starter.niche, starter.edge, starter.next_step,
          starter.signal, starter.source_name, starter.source_url, p_starter)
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

-- Start building: a taken starter already has a track, so the build steps are added to it instead of a second one.
create or replace function start_idea_track(p_idea uuid, p_launch timestamptz default null, p_user uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  who uuid := coalesce((select auth.uid()), p_user);
  idea ideas;
  launch timestamptz := coalesce(p_launch, now() + interval '28 days');
  opp_id uuid;
  v_track uuid;
  first_sort int;
begin
  if who is null then raise exception 'no user'; end if;
  select * into idea from ideas where id = p_idea and user_id = who;
  if idea.id is null then raise exception 'idea not found'; end if;
  if idea.opportunity_id is not null and idea.status = 'building' then return idea.opportunity_id; end if;
  if idea.owners_yes < 3 then
    raise exception 'Talk to at least 3 owners first: % of 3 said yes', idea.owners_yes using errcode = 'P0001';
  end if;
  if launch < now() + interval '3 days' then raise exception 'launch date must be at least 3 days ahead'; end if;

  select t.id, t.opportunity_id into v_track, opp_id
    from tracks t where t.user_id = who and t.opportunity_id = idea.opportunity_id;
  if v_track is null then
    insert into opportunities (kind, title, url, summary, mode, apply_deadline, source, status)
    values ('product', idea.title, 'https://pythonhack000.github.io/tminus/#/ideas/' || idea.id,
            nullif(idea.pitch, ''), 'online', launch, 'idea', 'open')
    returning id into opp_id;
    insert into tracks (user_id, opportunity_id, status, next_step)
    values (who, opp_id, 'in_progress', idea.next_step)
    returning id into v_track;
  else
    update opportunities set apply_deadline = launch where id = opp_id;
  end if;
  select coalesce(max(sort) + 1, 0) into first_sort from milestones where track_id = v_track;

  insert into milestones (user_id, track_id, title, due_at, done_at, sort, source, evidence)
  values (who, v_track, 'Demand checked with owners', null, now(), first_sort, 'rules',
          format('%s of %s owners said yes', idea.owners_yes, idea.owners_asked));
  insert into milestones (user_id, track_id, title, due_at, sort, source)
  -- Every step is due at 18:00 Dushanbe on its day, like other T-minus deadlines; the last one is the launch itself.
  select who, v_track, s.title,
         case when s.share = 1 then launch
              else least(launch, (date_trunc('day', (now() + (launch - now()) * s.share) at time zone 'Asia/Dushanbe')
                                  + interval '18 hours') at time zone 'Asia/Dushanbe') end,
         first_sort + row_number() over (order by s.share), 'rules'
    from product_steps() s;

  update ideas set opportunity_id = opp_id, status = 'building' where id = p_idea;
  return opp_id;
end $$;
