-- One round of 25 December: the forge, the evening report, money he counts by his own hand, credits as a pile, big hackathons back in theirs.

-- Money that came in says so, and a deed with a clip in the chat too: the first closes nothing, the second cannot be unticked.
CREATE OR REPLACE FUNCTION public.life_scenes(p_since timestamp with time zone, p_user uuid DEFAULT NULL::uuid)
 RETURNS TABLE(kind text, at timestamp with time zone, title text, cat text, item uuid)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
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
  select case e.kind when 'submitted' then 'sent' when 'won' then 'won' else 'money' end, e.at, left(e.title, 160), case when e.kind = 'money' then 'income' else mine.cat end, null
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
  select s.kind, s.at, left(s.note, 160), case when s.tg_file_id is not null then 'file' end, s.item_id
    from scenes s where s.user_id = (select id from me) and s.at >= p_since;
$function$;

CREATE OR REPLACE FUNCTION public.upsert_opportunities(items jsonb, fill_only boolean DEFAULT false)
 RETURNS TABLE(id uuid, url text, existed boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r jsonb;
  row_id uuid;
  was boolean;
begin
  for r in select * from jsonb_array_elements(items) loop
    select o.id into row_id from opportunities o where o.url = r ->> 'url';
    was := row_id is not null;
    if not was then
      insert into opportunities (kind, title, org, url, summary, location_country, mode, apply_deadline, starts_at, ends_at,
                                 funding, cost_estimate_usd, prize_usd, requirements, source, status, participants, themes, cover)
      values ((r ->> 'kind')::opp_kind, r ->> 'title', r ->> 'org', r ->> 'url', r ->> 'summary', r ->> 'location_country',
              (r ->> 'mode')::opp_mode, (r ->> 'apply_deadline')::timestamptz, (r ->> 'starts_at')::timestamptz,
              (r ->> 'ends_at')::timestamptz, (r ->> 'funding')::opp_funding, (r ->> 'cost_estimate_usd')::numeric,
              (r ->> 'prize_usd')::numeric, coalesce(r -> 'requirements', '{}'::jsonb), r ->> 'source',
              coalesce((r ->> 'status')::opp_status, 'open'), (r ->> 'participants')::int,
              case when r ? 'themes' then array(select jsonb_array_elements_text(r -> 'themes')) end, r ->> 'cover')
      returning opportunities.id into row_id;
    elsif fill_only then
      update opportunities o set
        -- A mail or a routine may not have known what it was; a feed of hackathons does.
        kind = case when o.kind = 'other' then coalesce((r ->> 'kind')::opp_kind, o.kind) else o.kind end,
        org = coalesce(o.org, r ->> 'org'),
        summary = coalesce(o.summary, r ->> 'summary'),
        location_country = coalesce(o.location_country, r ->> 'location_country'),
        mode = coalesce(o.mode, (r ->> 'mode')::opp_mode),
        -- Passed, and the feed has a later one: they gave more time.
        apply_deadline = case when o.apply_deadline is null or (o.apply_deadline < now() and (r ->> 'apply_deadline')::timestamptz > now())
                              then coalesce((r ->> 'apply_deadline')::timestamptz, o.apply_deadline) else o.apply_deadline end,
        starts_at = coalesce(o.starts_at, (r ->> 'starts_at')::timestamptz),
        ends_at = coalesce(o.ends_at, (r ->> 'ends_at')::timestamptz),
        funding = coalesce(o.funding, (r ->> 'funding')::opp_funding),
        prize_usd = coalesce(o.prize_usd, (r ->> 'prize_usd')::numeric),
        participants = coalesce((r ->> 'participants')::int, o.participants),
        themes = coalesce(o.themes, case when r ? 'themes' then array(select jsonb_array_elements_text(r -> 'themes')) end),
        cover = coalesce(r ->> 'cover', o.cover),
        last_checked_at = now()
      where o.id = row_id;
    else
      update opportunities o set
        kind = coalesce((r ->> 'kind')::opp_kind, o.kind),
        title = coalesce(r ->> 'title', o.title),
        org = coalesce(r ->> 'org', o.org),
        summary = coalesce(r ->> 'summary', o.summary),
        location_country = coalesce(r ->> 'location_country', o.location_country),
        mode = coalesce((r ->> 'mode')::opp_mode, o.mode),
        apply_deadline = coalesce((r ->> 'apply_deadline')::timestamptz, o.apply_deadline),
        starts_at = coalesce((r ->> 'starts_at')::timestamptz, o.starts_at),
        ends_at = coalesce((r ->> 'ends_at')::timestamptz, o.ends_at),
        funding = coalesce((r ->> 'funding')::opp_funding, o.funding),
        cost_estimate_usd = coalesce((r ->> 'cost_estimate_usd')::numeric, o.cost_estimate_usd),
        prize_usd = coalesce((r ->> 'prize_usd')::numeric, o.prize_usd),
        requirements = case when r ? 'requirements' and r -> 'requirements' <> '{}'::jsonb then r -> 'requirements' else o.requirements end,
        source = coalesce(r ->> 'source', o.source),
        status = coalesce((r ->> 'status')::opp_status, o.status),
        participants = coalesce((r ->> 'participants')::int, o.participants),
        themes = coalesce(case when r ? 'themes' then array(select jsonb_array_elements_text(r -> 'themes')) end, o.themes),
        cover = coalesce(r ->> 'cover', o.cover),
        last_checked_at = now()
      where o.id = row_id;
    end if;
    id := row_id; url := r ->> 'url'; existed := was;
    return next;
  end loop;
end $function$;

update opportunities set kind = 'hackathon' where kind = 'other' and url ~ '^https://[a-z0-9-]+\.devpost\.com';

-- The organiser goes along: a big name is a reason to look.
drop function bot_radar(uuid, integer);
CREATE FUNCTION public.bot_radar(p_user uuid, p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, kind opp_kind, title text, url text, summary text, apply_deadline timestamp with time zone, prize_usd numeric, funding opp_funding, participants integer, themes text[], requirements jsonb, verdict verdict, reason text, mode opp_mode, org text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select o.id, o.kind, coalesce(ov.fields ->> 'title', o.title), o.url, coalesce(ov.fields ->> 'summary', o.summary),
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as deadline,
         o.prize_usd, o.funding, o.participants, o.themes, o.requirements, e.verdict, e.reason, o.mode, o.org
  from opportunities o
  left join tracks t on t.opportunity_id = o.id and t.user_id = p_user
  left join eligibility e on e.opportunity_id = o.id and e.user_id = p_user
  left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = p_user
  left join profile p on p.user_id = p_user
  where t.id is null
    and not hides_opportunity(p.avoid_countries, p.skip_roles, o.kind, coalesce(ov.fields ->> 'title', o.title), o.themes, o.mode,
                              o.location_country, p.skip_paid, o.funding, o.cost_estimate_usd)
    and coalesce(e.verdict, 'maybe') <> 'no'
    and o.status <> 'closed'
    and (o.apply_deadline is null or o.apply_deadline > now())
  order by deadline nulls last
  limit p_limit;
$function$;
revoke all on function bot_radar(uuid, integer) from public, anon, authenticated;
grant execute on function bot_radar(uuid, integer) to service_role;

alter table daily_picks drop constraint daily_picks_pile_check;
alter table daily_picks add constraint daily_picks_pile_check check (pile in ('hack', 'job', 'intern', 'school', 'grant', 'credit'));

-- The forge: no ideas given means a new one is asked for. That one needs the web and the other models, so it waits for the Mac.
alter table idea_studies drop constraint idea_studies_idea_ids_check;
alter table idea_studies add constraint idea_studies_idea_ids_check check (cardinality(idea_ids) <= 5);
alter table idea_studies add column taken_at timestamptz;
comment on column idea_studies.taken_at is 'when the Mac put it on the anvil; the server leaves it alone for half an hour';

create or replace function studies_to_do()
returns setof idea_studies language sql stable set search_path = public as $$
  select * from idea_studies
   where answer is null and tries < 6 and cardinality(idea_ids) > 0 and created_at < now() - interval '10 minutes'
     and (taken_at is null or taken_at < now() - interval '30 minutes');
$$;

alter table move_calls drop constraint move_calls_slot_check;
alter table move_calls add constraint move_calls_slot_check check (slot in ('morning', 'noon', 'dusk', 'night', 'episode', 'report'));
select cron.schedule('life-report', '30 18 * * *', $$select public.call_edge('life-daily?run=report')$$);

-- A row a day and not a row a prayer: two years of them fit into one answer.
create function prayed_days(p_from date)
returns table (day date, whats text[]) language sql stable security invoker set search_path = public as $$
  select d.day, array_agg(d.what order by d.what) from day_marks d where d.user_id = (select auth.uid()) and d.day >= p_from group by d.day;
$$;
revoke execute on function prayed_days(date) from public, anon;
grant execute on function prayed_days(date) to authenticated;
