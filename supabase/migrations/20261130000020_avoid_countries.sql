-- Countries he will not travel to (Russia: military draft risk). Remote work from there is still fine.
alter table profile add column avoid_countries text[] not null default '{}';

-- Country names in the catalogue become ISO alpha-2, so one code matches every spelling.
update opportunities set location_country = 'RU' where location_country ilike any (array['russia', 'russian federation', 'россия']);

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
    -- Countries he must not travel to: only fully remote items from there.
    and not (coalesce(o.mode, 'onsite') <> 'online' and upper(coalesce(o.location_country, '')) = any(coalesce(p.avoid_countries, '{}')))
    and coalesce(e.verdict, 'maybe') <> 'no'
    and o.status <> 'closed'
    and (o.apply_deadline is null or o.apply_deadline > now())
  order by deadline nulls last
  limit p_limit;
$$;
revoke execute on function bot_radar(uuid, int) from public, anon, authenticated;
grant execute on function bot_radar(uuid, int) to service_role;

update profile set avoid_countries = array['RU'] where user_id in (select distinct user_id from tracks);
