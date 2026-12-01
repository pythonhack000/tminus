-- He does not take anything he has to pay for (fee, tuition, ticket). 'paid' funding now means exactly that.
alter table profile add column skip_paid boolean not null default false;

-- Two items were marked paid because they pay the participant: fix them so the rule does not hide them.
update opportunities set funding = 'free' where funding = 'paid' and title ilike 'Yandex paid internship%';
update opportunities set funding = 'fully_funded' where funding = 'paid' and title ilike 'Google Summer of Code%';

create function hides_opportunity(p_avoid text[], p_skip text, p_kind opp_kind, p_title text, p_themes text[], p_mode opp_mode,
                                  p_country text, p_skip_paid boolean, p_funding opp_funding, p_cost numeric)
returns boolean language sql immutable set search_path = public as $$
  select hides_opportunity(p_avoid, p_skip, p_kind, p_title, p_themes, p_mode, p_country)
      or (coalesce(p_skip_paid, false) and p_kind <> 'hackathon' and (p_funding = 'paid' or coalesce(p_cost, 0) > 0));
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
    and not hides_opportunity(p.avoid_countries, p.skip_roles, o.kind, coalesce(ov.fields ->> 'title', o.title), o.themes, o.mode,
                              o.location_country, p.skip_paid, o.funding, o.cost_estimate_usd)
    and coalesce(e.verdict, 'maybe') <> 'no'
    and o.status <> 'closed'
    and (o.apply_deadline is null or o.apply_deadline > now())
  order by deadline nulls last
  limit p_limit;
$$;
revoke execute on function bot_radar(uuid, int) from public, anon, authenticated;
grant execute on function bot_radar(uuid, int) to service_role;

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
   or not hides_opportunity(p.avoid_countries, p.skip_roles, o.kind, coalesce(ov.fields ->> 'title', o.title), o.themes, o.mode,
                            o.location_country, p.skip_paid, o.funding, o.cost_estimate_usd);

update profile set skip_paid = true where user_id in (select distinct user_id from tracks);
