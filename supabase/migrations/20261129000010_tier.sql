-- Participants and themes for the tier list; a richer Radar feed for the bot.
alter table opportunities add column participants int, add column themes text[];

create or replace function upsert_opportunities(items jsonb, fill_only boolean default false)
returns table (id uuid, url text, existed boolean)
language plpgsql security definer set search_path = public as $$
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
                                 funding, cost_estimate_usd, prize_usd, requirements, source, status, participants, themes)
      values ((r ->> 'kind')::opp_kind, r ->> 'title', r ->> 'org', r ->> 'url', r ->> 'summary', r ->> 'location_country',
              (r ->> 'mode')::opp_mode, (r ->> 'apply_deadline')::timestamptz, (r ->> 'starts_at')::timestamptz,
              (r ->> 'ends_at')::timestamptz, (r ->> 'funding')::opp_funding, (r ->> 'cost_estimate_usd')::numeric,
              (r ->> 'prize_usd')::numeric, coalesce(r -> 'requirements', '{}'::jsonb), r ->> 'source',
              coalesce((r ->> 'status')::opp_status, 'open'), (r ->> 'participants')::int,
              case when r ? 'themes' then array(select jsonb_array_elements_text(r -> 'themes')) end)
      returning opportunities.id into row_id;
    elsif fill_only then
      update opportunities o set
        org = coalesce(o.org, r ->> 'org'),
        summary = coalesce(o.summary, r ->> 'summary'),
        location_country = coalesce(o.location_country, r ->> 'location_country'),
        mode = coalesce(o.mode, (r ->> 'mode')::opp_mode),
        apply_deadline = coalesce(o.apply_deadline, (r ->> 'apply_deadline')::timestamptz),
        starts_at = coalesce(o.starts_at, (r ->> 'starts_at')::timestamptz),
        ends_at = coalesce(o.ends_at, (r ->> 'ends_at')::timestamptz),
        funding = coalesce(o.funding, (r ->> 'funding')::opp_funding),
        prize_usd = coalesce(o.prize_usd, (r ->> 'prize_usd')::numeric),
        participants = coalesce((r ->> 'participants')::int, o.participants),
        themes = coalesce(o.themes, case when r ? 'themes' then array(select jsonb_array_elements_text(r -> 'themes')) end),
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
        last_checked_at = now()
      where o.id = row_id;
    end if;
    id := row_id; url := r ->> 'url'; existed := was;
    return next;
  end loop;
end $$;


create or replace view my_opportunities with (security_invoker = true) as
select
  o.id,
  o.kind,
  coalesce(ov.fields ->> 'title', o.title) as title,
  coalesce(ov.fields ->> 'org', o.org) as org,
  o.url,
  coalesce(ov.fields ->> 'summary', o.summary) as summary,
  o.location_country,
  o.mode,
  case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as apply_deadline,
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
  t.id as track_id,
  coalesce(t.status, 'new') as track_status,
  t.project_path,
  t.checked_at,
  o.participants,
  o.themes
from opportunities o
left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = (select auth.uid())
left join eligibility e on e.opportunity_id = o.id and e.user_id = (select auth.uid())
left join tracks t on t.opportunity_id = o.id and t.user_id = (select auth.uid());


drop function if exists bot_radar(uuid, int);
create function bot_radar(p_user uuid, p_limit int default 50)
returns table (id uuid, kind opp_kind, title text, url text, summary text, apply_deadline timestamptz, prize_usd numeric, funding opp_funding, participants int, themes text[], requirements jsonb, verdict verdict, reason text)
language sql stable security definer set search_path = public as $$
  select o.id, o.kind, coalesce(ov.fields ->> 'title', o.title), o.url, coalesce(ov.fields ->> 'summary', o.summary),
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as deadline,
         o.prize_usd, o.funding, o.participants, o.themes, o.requirements, e.verdict, e.reason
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
