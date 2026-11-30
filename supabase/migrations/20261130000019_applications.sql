-- Applications (everything except hackathons): where each one went, with which CV, and what came back.
alter table tracks
  add column applied_at timestamptz,
  add column applied_via text,
  add column cv_version text,
  add column response text check (response in ('silence', 'replied', 'interview', 'offer', 'rejected')),
  add column response_at timestamptz;

-- Days after sending before the bot asks for a follow-up.
create function follow_up_days() returns int language sql immutable as $$ select 7 $$;

-- Claude calls this right after an application is sent: ticks "Application sent" and schedules the follow-up.
create function record_application(p_track uuid, p_via text, p_cv text, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  tr tracks;
begin
  select * into tr from tracks where id = p_track;
  if tr.id is null then raise exception 'track % not found', p_track; end if;

  update tracks set status = 'submitted', applied_at = coalesce(applied_at, now()), applied_via = p_via,
                    cv_version = p_cv, updated_at = now()
   where id = p_track;

  update milestones set done_at = coalesce(done_at, now()), evidence = coalesce(p_note, evidence), source = 'check'
   where track_id = p_track and title = 'Application sent';
  if not found then
    insert into milestones (user_id, track_id, title, done_at, sort, source, evidence)
    select tr.user_id, p_track, 'Application sent', now(), coalesce(max(sort), -1) + 1, 'check', p_note
      from milestones where track_id = p_track;
  end if;

  if not exists (select 1 from milestones where track_id = p_track and title = 'Follow-up') then
    insert into milestones (user_id, track_id, title, due_at, sort, source, evidence)
    select tr.user_id, p_track, 'Follow-up', now() + make_interval(days => follow_up_days()), coalesce(max(sort), -1) + 1,
           'rules', 'No answer yet? Send a short follow-up.'
      from milestones where track_id = p_track;
  end if;
end $$;

-- What came back. Offer and rejection close the track; any answer closes the follow-up step.
create function record_response(p_track uuid, p_response text, p_note text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  tr tracks;
begin
  if p_response not in ('silence', 'replied', 'interview', 'offer', 'rejected') then
    raise exception 'response must be silence, replied, interview, offer or rejected';
  end if;
  select * into tr from tracks where id = p_track;
  if tr.id is null then raise exception 'track % not found', p_track; end if;
  if tr.applied_at is null then raise exception 'record the application first'; end if;

  update tracks set response = p_response, response_at = now(), updated_at = now(),
                    status = case p_response when 'offer' then 'accepted'::track_status
                                             when 'rejected' then 'rejected'::track_status else status end,
                    closed_at = case when p_response in ('offer', 'rejected') then now() else closed_at end
   where id = p_track;

  update milestones set done_at = now(), evidence = coalesce(p_note, p_response), source = 'check'
   where track_id = p_track and title = 'Follow-up' and done_at is null;

  if p_response = 'interview' and not exists (select 1 from milestones where track_id = p_track and title = 'Interview prep') then
    insert into milestones (user_id, track_id, title, sort, source, evidence)
    select tr.user_id, p_track, 'Interview prep', coalesce(max(sort), -1) + 1, 'rules', p_note
      from milestones where track_id = p_track;
  end if;
  return p_response;
end $$;

revoke execute on function record_application(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function record_response(uuid, text, text) from public, anon, authenticated;
grant execute on function record_application(uuid, text, text, text) to service_role;
grant execute on function record_response(uuid, text, text) to service_role;

-- The funnel: sent -> answered -> interview -> offer, overall and per kind, site and CV version.
create function apply_funnel(p_user uuid)
returns table (dim text, key text, sent int, answered int, interviews int, offers int, rejected int)
language sql stable security definer set search_path = public as $$
  with a as (
    select o.kind::text as kind, coalesce(nullif(t.applied_via, ''), 'unknown') as via,
           coalesce(nullif(t.cv_version, ''), 'unknown') as cv, t.response
      from tracks t join opportunities o on o.id = t.opportunity_id
     where t.user_id = p_user and t.applied_at is not null and o.kind <> 'hackathon'
  ), d as (
    select 'all' as dim, 'all' as key, response from a
    union all select 'kind', kind, response from a
    union all select 'via', via, response from a
    union all select 'cv', cv, response from a
  )
  select dim, key, count(*)::int,
         count(*) filter (where response in ('replied', 'interview', 'offer', 'rejected'))::int,
         count(*) filter (where response in ('interview', 'offer'))::int,
         count(*) filter (where response = 'offer')::int,
         count(*) filter (where response = 'rejected')::int
    from d group by dim, key
   order by case dim when 'all' then 0 when 'kind' then 1 when 'via' then 2 else 3 end, count(*) desc;
$$;
revoke execute on function apply_funnel(uuid) from public, anon, authenticated;
grant execute on function apply_funnel(uuid) to service_role;

-- The hackathon score stays about hackathons; applications have their own funnel.
create or replace function track_stats(p_user uuid)
returns table (submitted int, won int, lost int, dropped int, prize_usd numeric)
language sql stable security definer set search_path = public as $$
  select count(*) filter (where t.status in ('submitted', 'accepted', 'rejected'))::int,
         count(*) filter (where t.status = 'accepted')::int,
         count(*) filter (where t.status = 'rejected')::int,
         count(*) filter (where t.status = 'dropped')::int,
         coalesce(sum(t.prize_won_usd) filter (where t.status = 'accepted'), 0)
    from tracks t join opportunities o on o.id = t.opportunity_id
   where t.user_id = p_user and o.kind = 'hackathon';
$$;

-- Tracks carry their kind and application state, so agents can tell an application from a hackathon.
drop function bot_tracks(uuid);
create function bot_tracks(p_user uuid)
returns table (id uuid, title text, url text, kind opp_kind, status track_status, apply_deadline timestamptz,
               project_path text, checked_at timestamptz, milestones jsonb,
               results_at timestamptz, closed_at timestamptz,
               applied_at timestamptz, applied_via text, cv_version text, response text)
language sql stable security definer set search_path = public as $$
  select t.id, coalesce(ov.fields ->> 'title', o.title), o.url, o.kind, t.status,
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as deadline,
         t.project_path, t.checked_at,
         coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'due_at', m.due_at, 'done_at', m.done_at,
                                                       'evidence', m.evidence, 'source', m.source) order by m.sort, m.due_at)
                   from milestones m where m.track_id = t.id), '[]'::jsonb),
         t.results_at, t.closed_at, t.applied_at, t.applied_via, t.cv_version, t.response
  from tracks t
  join opportunities o on o.id = t.opportunity_id
  left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = p_user
  where t.user_id = p_user and t.status in ('want', 'drafting', 'ready', 'submitted', 'in_progress')
  order by deadline nulls last;
$$;
revoke execute on function bot_tracks(uuid) from public, anon, authenticated;
grant execute on function bot_tracks(uuid) to service_role;

-- The weekly batch needs to know what is remote.
drop function bot_radar(uuid, int);
create function bot_radar(p_user uuid, p_limit int default 50)
returns table (id uuid, kind opp_kind, title text, url text, summary text, apply_deadline timestamptz, prize_usd numeric,
               funding opp_funding, participants int, themes text[], requirements jsonb, verdict verdict, reason text,
               mode opp_mode)
language sql stable security definer set search_path = public as $$
  select o.id, o.kind, coalesce(ov.fields ->> 'title', o.title), o.url, coalesce(ov.fields ->> 'summary', o.summary),
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as deadline,
         o.prize_usd, o.funding, o.participants, o.themes, o.requirements, e.verdict, e.reason, o.mode
  from opportunities o
  left join tracks t on t.opportunity_id = o.id and t.user_id = p_user
  left join eligibility e on e.opportunity_id = o.id and e.user_id = p_user
  left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = p_user
  where t.id is null and coalesce(e.verdict, 'maybe') <> 'no'
    and o.status <> 'closed'
    and (o.apply_deadline is null or o.apply_deadline > now())
  order by deadline nulls last
  limit p_limit;
$$;
revoke execute on function bot_radar(uuid, int) from public, anon, authenticated;
grant execute on function bot_radar(uuid, int) to service_role;

-- Jobs rarely have a deadline; without one, the steps count back from "apply within 5 days".
create or replace function seed_steps(p_opportunity uuid, p_user uuid default null)
returns int
language plpgsql security definer set search_path = public as $$
declare
  who uuid := coalesce((select auth.uid()), p_user);
  tr tracks;
  opp_kind_v opp_kind;
  deadline timestamptz;
  added int;
begin
  if who is null then raise exception 'no user'; end if;
  select * into tr from tracks where opportunity_id = p_opportunity and user_id = who;
  if tr.id is null or exists (select 1 from milestones where track_id = tr.id) then return 0; end if;

  select o.kind,
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end
    into opp_kind_v, deadline
    from opportunities o
    left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = who
   where o.id = p_opportunity;
  if deadline is null and opp_kind_v <> 'hackathon' then deadline := now() + interval '5 days'; end if;

  insert into milestones (user_id, track_id, title, due_at, sort, source)
  select who, tr.id, s.title,
         case when deadline - make_interval(hours => s.hours_before) > now() then deadline - make_interval(hours => s.hours_before) end,
         row_number() over (order by s.hours_before desc) - 1, 'rules'
    from step_template(opp_kind_v) s;
  get diagnostics added = row_count;
  return added;
end $$;

-- Sunday 04:00 UTC = 09:00 Dushanbe: five picks of the week plus applications waiting for an answer.
select cron.schedule('tminus-batch', '0 4 * * 0', $$select public.call_edge('telegram?run=batch')$$);

-- Re-register the bot commands so /batch and /funnel show up in the Telegram menu.
select public.call_edge('telegram?setup=1');
