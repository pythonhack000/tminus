-- The morning portion is ranked on the server, and a trip is told by its country.
drop function bot_radar(uuid, integer);
CREATE FUNCTION public.bot_radar(p_user uuid, p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, kind opp_kind, title text, url text, summary text, apply_deadline timestamp with time zone, prize_usd numeric, funding opp_funding, participants integer, themes text[], requirements jsonb, verdict verdict, reason text, mode opp_mode, org text, location_country text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select o.id, o.kind, coalesce(ov.fields ->> 'title', o.title), o.url, coalesce(ov.fields ->> 'summary', o.summary),
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as deadline,
         o.prize_usd, o.funding, o.participants, o.themes, o.requirements, e.verdict, e.reason, o.mode, o.org, o.location_country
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
