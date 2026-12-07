-- The public list of open opportunities (github.com/pythonhack000/student-opportunities rebuilds from it daily).
-- Only the shared catalogue: no overrides, verdicts or tracks of the owner. Nothing that costs money to join.
create function public_catalogue()
returns table (kind opp_kind, title text, org text, url text, mode opp_mode, location_country text,
               apply_deadline timestamptz, funding opp_funding, prize_usd numeric, themes text[])
language sql stable security definer set search_path = public as $$
  select o.kind, o.title, o.org, o.url, o.mode, o.location_country, o.apply_deadline, o.funding, o.prize_usd, o.themes
    from opportunities o
   where o.status <> 'closed'
     and (o.apply_deadline is null or o.apply_deadline > now())
     and o.funding is distinct from 'paid'
     and coalesce(o.cost_estimate_usd, 0) <= 0
   order by o.apply_deadline nulls last, o.title
   limit 2000;
$$;
revoke execute on function public_catalogue() from public;
grant execute on function public_catalogue() to anon, authenticated, service_role;
