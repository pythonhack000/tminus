-- Roles he does not want (frontend-only work), as a regex matched on the title and themes of non-hackathons.
alter table profile add column skip_roles text;

-- One rule for the bot and the site: onsite in an avoided country, or a role he skips.
create function hides_opportunity(p_avoid text[], p_skip text, p_kind opp_kind, p_title text, p_themes text[], p_mode opp_mode, p_country text)
returns boolean language sql immutable set search_path = public as $$
  select (coalesce(p_mode::text, 'onsite') <> 'online' and upper(coalesce(p_country, '')) = any(coalesce(p_avoid, '{}')))
      or (p_kind <> 'hackathon' and coalesce(p_skip, '') <> ''
          and (coalesce(p_title, '') ~* p_skip or exists (select 1 from unnest(coalesce(p_themes, '{}')) th where th ~* p_skip)));
$$;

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
  left join profile p on p.user_id = p_user
  where t.id is null
    and not hides_opportunity(p.avoid_countries, p.skip_roles, o.kind, coalesce(ov.fields ->> 'title', o.title), o.themes, o.mode, o.location_country)
    and coalesce(e.verdict, 'maybe') <> 'no'
    and o.status <> 'closed'
    and (o.apply_deadline is null or o.apply_deadline > now())
  order by deadline nulls last
  limit p_limit;
$$;
revoke execute on function bot_radar(uuid, int) from public, anon, authenticated;
grant execute on function bot_radar(uuid, int) to service_role;

-- The site's Radar gets the same rule; anything already on his board stays visible.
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
left join tracks t on t.opportunity_id = o.id and t.user_id = (select auth.uid())
left join profile p on p.user_id = (select auth.uid())
where t.id is not null
   or not hides_opportunity(p.avoid_countries, p.skip_roles, o.kind, coalesce(ov.fields ->> 'title', o.title), o.themes, o.mode, o.location_country);

update profile set skip_roles = 'front[ -]?end|фронт[ -]?енд|интерфейс|верстальщик|vue\.?js|angular|ui developer'
where user_id in (select distinct user_id from tracks);
