-- What a card has to tell before he decides: what it is about, how the prizes are split, which of them he can take.
alter table opportunities add column brief jsonb check (jsonb_typeof(brief) = 'object');
comment on column opportunities.brief is 'in Russian: about, prizes, aim, and win_usd, the money that aim pays';

create or replace view my_opportunities with (security_invoker = true) as
 SELECT o.id,
    o.kind,
    COALESCE(ov.fields ->> 'title'::text, o.title) AS title,
    COALESCE(ov.fields ->> 'org'::text, o.org) AS org,
    o.url,
    COALESCE(ov.fields ->> 'summary'::text, o.summary) AS summary,
    o.location_country,
    o.mode,
        CASE
            WHEN ov.fields ? 'apply_deadline'::text THEN (ov.fields ->> 'apply_deadline'::text)::timestamp with time zone
            ELSE o.apply_deadline
        END AS apply_deadline,
    o.starts_at,
    o.ends_at,
    o.funding,
    o.cost_estimate_usd,
    o.prize_usd,
    o.requirements,
    o.status,
    o.discovered_at,
    e.verdict,
    e.reason,
    t.id AS track_id,
    COALESCE(t.status, 'new'::track_status) AS track_status,
    t.project_path,
    t.checked_at,
    o.participants,
    o.themes,
    o.cover,
    o.brief
   FROM opportunities o
     LEFT JOIN opportunity_overrides ov ON ov.opportunity_id = o.id AND ov.user_id = (( SELECT auth.uid() AS uid))
     LEFT JOIN eligibility e ON e.opportunity_id = o.id AND e.user_id = (( SELECT auth.uid() AS uid))
     LEFT JOIN tracks t ON t.opportunity_id = o.id AND t.user_id = (( SELECT auth.uid() AS uid))
     LEFT JOIN profile p ON p.user_id = (( SELECT auth.uid() AS uid))
  WHERE t.id IS NOT NULL OR NOT hides_opportunity(p.avoid_countries, p.skip_roles, o.kind, COALESCE(ov.fields ->> 'title'::text, o.title), o.themes, o.mode, o.location_country, p.skip_paid, o.funding, o.cost_estimate_usd);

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
                                 funding, cost_estimate_usd, prize_usd, requirements, source, status, participants, themes, cover, brief)
      values ((r ->> 'kind')::opp_kind, r ->> 'title', r ->> 'org', r ->> 'url', r ->> 'summary', r ->> 'location_country',
              (r ->> 'mode')::opp_mode, (r ->> 'apply_deadline')::timestamptz, (r ->> 'starts_at')::timestamptz,
              (r ->> 'ends_at')::timestamptz, (r ->> 'funding')::opp_funding, (r ->> 'cost_estimate_usd')::numeric,
              (r ->> 'prize_usd')::numeric, coalesce(r -> 'requirements', '{}'::jsonb), r ->> 'source',
              coalesce((r ->> 'status')::opp_status, 'open'), (r ->> 'participants')::int,
              case when r ? 'themes' then array(select jsonb_array_elements_text(r -> 'themes')) end, r ->> 'cover', r -> 'brief')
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
        brief = coalesce(o.brief, r -> 'brief'),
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
        brief = coalesce(r -> 'brief', o.brief),
        last_checked_at = now()
      where o.id = row_id;
    end if;
    id := row_id; url := r ->> 'url'; existed := was;
    return next;
  end loop;
end $function$;
