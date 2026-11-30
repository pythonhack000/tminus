-- The public track record: sent and won entries only, for LinkedIn and a CV. Everything else stays private.
-- T-minus has one user (sign-ups are off), so the record is that user's.
alter table tracks add column projects jsonb not null default '[]'::jsonb, add column public boolean not null default true;

create function public_record()
returns table (title text, url text, kind opp_kind, year int, outcome text, award text, prize_usd numeric, projects jsonb)
language sql stable security definer set search_path = public as $$
  select coalesce(ov.fields ->> 'title', o.title), o.url, o.kind,
         extract(year from coalesce(case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz end,
                                    o.apply_deadline, t.closed_at, t.updated_at))::int,
         case when t.status = 'accepted' then 'won' else 'submitted' end,
         case when t.status = 'accepted' then t.award end,
         case when t.status = 'accepted' then t.prize_won_usd end,
         t.projects
    from tracks t
    join opportunities o on o.id = t.opportunity_id
    left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = t.user_id
   where t.status in ('submitted', 'accepted', 'rejected') and t.public and o.kind = 'hackathon'
   order by coalesce(o.apply_deadline, t.closed_at, t.updated_at) desc;
$$;
revoke execute on function public_record() from public;
grant execute on function public_record() to anon, authenticated, service_role;
