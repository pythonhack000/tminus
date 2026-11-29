-- Hybrid discovery: fill-only upsert for the scanner, scan health log, daily cron.

-- fill_only = true: existing values win and only empty fields are filled (scanner data is less exact
-- than email or routine data). fill_only = false keeps the previous behaviour.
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
                                 funding, cost_estimate_usd, prize_usd, requirements, source, status)
      values ((r ->> 'kind')::opp_kind, r ->> 'title', r ->> 'org', r ->> 'url', r ->> 'summary', r ->> 'location_country',
              (r ->> 'mode')::opp_mode, (r ->> 'apply_deadline')::timestamptz, (r ->> 'starts_at')::timestamptz,
              (r ->> 'ends_at')::timestamptz, (r ->> 'funding')::opp_funding, (r ->> 'cost_estimate_usd')::numeric,
              (r ->> 'prize_usd')::numeric, coalesce(r -> 'requirements', '{}'::jsonb), r ->> 'source',
              coalesce((r ->> 'status')::opp_status, 'open'))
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
        last_checked_at = now()
      where o.id = row_id;
    end if;
    id := row_id; url := r ->> 'url'; existed := was;
    return next;
  end loop;
end $$;

drop function if exists upsert_opportunities(jsonb);
revoke execute on function upsert_opportunities(jsonb, boolean) from public, anon, authenticated;
grant execute on function upsert_opportunities(jsonb, boolean) to service_role;

-- One row per source per run, to notice an adapter that silently broke.
create table scan_runs (
  id bigint generated always as identity primary key,
  source text not null,
  found int not null,
  inserted int not null,
  error text,
  ran_at timestamptz not null default now()
);
alter table scan_runs enable row level security;
grant all on scan_runs to service_role;

-- Generic caller for cron jobs: function name -> Vault url prefix + shared key.
create function call_edge(fn text) returns void
language plpgsql security definer set search_path = public as $$
declare
  base text := (select decrypted_secret from vault.decrypted_secrets where name = 'functions_url');
  cron_key text := (select decrypted_secret from vault.decrypted_secrets where name = 'cron_key');
begin
  if base is null or cron_key is null then return; end if;
  perform net.http_post(
    url := base || '/' || fn,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-key', cron_key),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
end $$;
revoke execute on function call_edge(text) from public, anon, authenticated;

-- 01:00 UTC = 06:00 Dushanbe.
select cron.schedule('tminus-scan', '0 1 * * *', $$select public.call_edge('scan')$$);
