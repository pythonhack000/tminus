-- Review fixes: merge-safe upsert, age limits, empty citizenship, clearable override deadline.

-- 1+2. Upsert one item at a time; a field missing from the payload keeps the stored value.
create function upsert_opportunities(items jsonb)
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
                                 funding, cost_estimate_usd, prize_usd, requirements, source, status)
      values ((r ->> 'kind')::opp_kind, r ->> 'title', r ->> 'org', r ->> 'url', r ->> 'summary', r ->> 'location_country',
              (r ->> 'mode')::opp_mode, (r ->> 'apply_deadline')::timestamptz, (r ->> 'starts_at')::timestamptz,
              (r ->> 'ends_at')::timestamptz, (r ->> 'funding')::opp_funding, (r ->> 'cost_estimate_usd')::numeric,
              (r ->> 'prize_usd')::numeric, coalesce(r -> 'requirements', '{}'::jsonb), r ->> 'source',
              coalesce((r ->> 'status')::opp_status, 'open'))
      returning opportunities.id into row_id;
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
        last_checked_at = now()
      where o.id = row_id;
    end if;
    id := row_id; url := r ->> 'url'; existed := was;
    return next;
  end loop;
end $$;

revoke execute on function upsert_opportunities(jsonb) from public, anon, authenticated;
grant execute on function upsert_opportunities(jsonb) to service_role;

-- 3+4. Age limits and an empty citizenship list.
create or replace function compute_eligibility(p_user uuid, p_opp uuid)
returns table (verdict verdict, reason text)
language plpgsql stable security definer set search_path = public as $$
declare
  o opportunities;
  r jsonb;
  p profile;
  allowed text[];
  excluded text[];
  age int;
begin
  select * into o from opportunities where id = p_opp;
  r := o.requirements;
  select * into p from profile where user_id = p_user;

  if r is null or r = '{}'::jsonb then
    return query select 'maybe'::verdict, 'requirements not verified'; return;
  end if;
  if p.user_id is null then
    return query select 'maybe'::verdict, 'profile not filled'; return;
  end if;

  excluded := array(select jsonb_array_elements_text(coalesce(r -> 'citizenships_excluded', '[]')));
  allowed := array(select jsonb_array_elements_text(coalesce(r -> 'citizenships_allowed', '[]')));

  if (cardinality(excluded) > 0 or cardinality(allowed) > 0) and cardinality(p.citizenships) = 0 then
    return query select 'maybe'::verdict, 'citizenship not set'; return;
  end if;
  if cardinality(excluded) > 0 and p.citizenships <@ excluded then
    return query select 'no'::verdict, 'citizenship excluded: ' || array_to_string(excluded, ', '); return;
  end if;
  if cardinality(allowed) > 0 and not (p.citizenships && allowed) then
    return query select 'no'::verdict, 'citizenship not eligible, open to: ' || array_to_string(allowed, ', '); return;
  end if;
  if coalesce((r ->> 'students_only')::boolean, false) and not p.is_student then
    return query select 'no'::verdict, 'students only'; return;
  end if;
  if r ? 'max_year' and p.grad_year > (r ->> 'max_year')::int then
    return query select 'no'::verdict, 'graduation year after ' || (r ->> 'max_year'); return;
  end if;
  if r ? 'min_year' and p.grad_year < (r ->> 'min_year')::int then
    return query select 'no'::verdict, 'graduation year before ' || (r ->> 'min_year'); return;
  end if;
  if r ? 'age_min' or r ? 'age_max' then
    if p.birth_year is null then
      return query select 'maybe'::verdict, 'check the age limit'; return;
    end if;
    -- Age in the year the program starts (or the deadline year); off by at most one around birthdays.
    age := extract(year from coalesce(o.starts_at, o.apply_deadline, now()))::int - p.birth_year;
    if r ? 'age_max' and age > (r ->> 'age_max')::int then
      return query select 'no'::verdict, 'over the age limit of ' || (r ->> 'age_max'); return;
    end if;
    if r ? 'age_min' and age < (r ->> 'age_min')::int then
      return query select 'no'::verdict, 'under the minimum age of ' || (r ->> 'age_min'); return;
    end if;
  end if;
  if coalesce((r ->> 'english_cert_required')::boolean, false) and cardinality(p.english_certs) = 0 then
    return query select 'maybe'::verdict, 'needs IELTS/TOEFL'; return;
  end if;
  return query select 'yes'::verdict, 'meets the listed requirements';
end $$;

-- 5. An override key set to null clears the deadline; a missing key falls back to the catalogue.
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
  coalesce(t.status, 'new') as track_status
from opportunities o
left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = (select auth.uid())
left join eligibility e on e.opportunity_id = o.id and e.user_id = (select auth.uid())
left join tracks t on t.opportunity_id = o.id and t.user_id = (select auth.uid());
