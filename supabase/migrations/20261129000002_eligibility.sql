-- Structured eligibility: requirements x profile -> verdict + reason.
create function compute_eligibility(p_user uuid, p_opp uuid)
returns table (verdict verdict, reason text)
language plpgsql stable security definer set search_path = public as $$
declare
  r jsonb;
  p profile;
  allowed text[];
  excluded text[];
begin
  select requirements into r from opportunities where id = p_opp;
  select * into p from profile where user_id = p_user;

  if r is null or r = '{}'::jsonb then
    return query select 'maybe'::verdict, 'requirements not verified'; return;
  end if;
  if p.user_id is null then
    return query select 'maybe'::verdict, 'profile not filled'; return;
  end if;

  excluded := array(select jsonb_array_elements_text(coalesce(r -> 'citizenships_excluded', '[]')));
  allowed := array(select jsonb_array_elements_text(coalesce(r -> 'citizenships_allowed', '[]')));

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
  if (r ? 'age_min' or r ? 'age_max') and p.birth_year is null then
    return query select 'maybe'::verdict, 'check the age limit'; return;
  end if;
  if coalesce((r ->> 'english_cert_required')::boolean, false) and cardinality(p.english_certs) = 0 then
    return query select 'maybe'::verdict, 'needs IELTS/TOEFL'; return;
  end if;
  return query select 'yes'::verdict, 'meets the listed requirements';
end $$;

revoke execute on function compute_eligibility(uuid, uuid) from public, anon, authenticated;

-- Recompute rule-based rows for one user; LLM rows are only marked stale.
create function refresh_eligibility(p_user uuid, p_opp uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into eligibility (user_id, opportunity_id, verdict, reason, source, stale, checked_at)
  select p_user, o.id, c.verdict, c.reason, 'rules', false, now()
  from opportunities o, compute_eligibility(p_user, o.id) c
  where p_opp is null or o.id = p_opp
  on conflict (user_id, opportunity_id) do update
    set verdict = excluded.verdict, reason = excluded.reason, stale = false, checked_at = now()
    where eligibility.source = 'rules';

  update eligibility set stale = true
  where user_id = p_user and source = 'llm' and p_opp is null;
end $$;

revoke execute on function refresh_eligibility(uuid, uuid) from public, anon, authenticated;

create function on_profile_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform refresh_eligibility(new.user_id);
  return new;
end $$;

create trigger profile_eligibility after insert or update on profile
for each row execute function on_profile_change();

create function on_opportunity_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  for u in select user_id from profile loop
    perform refresh_eligibility(u, new.id);
  end loop;
  return new;
end $$;

create trigger opportunity_eligibility after insert or update of requirements on opportunities
for each row execute function on_opportunity_change();
