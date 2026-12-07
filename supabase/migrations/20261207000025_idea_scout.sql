-- The atlas finds ideas itself: a daily scout files launches from public feeds as "new" ideas of the owner,
-- Claude adds the adaptation for Dushanbe, and the owner takes or dismisses them. Dismissed ones never come back.
alter type idea_status add value if not exists 'new' before 'spark';
alter type idea_status add value if not exists 'dismissed';

alter table ideas
  add column origin text not null default 'owner' check (origin in ('owner', 'starter', 'auto')),
  add column source_name text check (char_length(source_name) <= 40),
  add column source_url text check (source_url ~ '^https?://' and char_length(source_url) <= 500),
  add column signal text check (char_length(signal) <= 120),
  add column score int check (score between 0 and 100),
  add column fit text check (char_length(fit) <= 600),
  add column adaptation text check (char_length(adaptation) <= 1200),
  add column donor_url text check (donor_url ~ '^https?://' and char_length(donor_url) <= 500),
  add column design_url text check (design_url ~ '^https?://' and char_length(design_url) <= 500),
  add column title_key text,
  add column reviewed_at timestamptz,
  add column found_at timestamptz;

update ideas set origin = 'starter' where user_id is null;
alter table ideas add constraint ideas_starter_origin check ((user_id is null) = (origin = 'starter'));

-- Dedupe: one row per source link and per normalized title for each owner, dismissed rows included.
create unique index ideas_source_url_uniq on ideas (user_id, source_url) where source_url is not null;
create unique index ideas_title_key_uniq on ideas (user_id, title_key) where title_key is not null;

-- The scout's insert: skips anything already seen by link or title, returns how many were new.
create function add_found_ideas(p_user uuid, p_items jsonb)
returns int
language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  added int := 0;
begin
  for r in select * from jsonb_array_elements(p_items) loop
    insert into ideas (user_id, origin, status, title, pitch, niche, source_name, source_url, signal, score, fit, donor_url, title_key, found_at)
    values (p_user, 'auto', 'new', left(btrim(r ->> 'title'), 120), left(coalesce(r ->> 'pitch', ''), 2000), left(r ->> 'niche', 80),
            r ->> 'source_name', r ->> 'source_url', left(r ->> 'signal', 120), (r ->> 'score')::int, left(r ->> 'fit', 600),
            r ->> 'donor_url', r ->> 'title_key', now())
    on conflict do nothing;
    if found then added := added + 1; end if;
  end loop;
  return added;
end $$;
revoke execute on function add_found_ideas(uuid, jsonb) from public, anon, authenticated;
grant execute on function add_found_ideas(uuid, jsonb) to service_role;

-- 02:00 UTC = 07:00 Dushanbe, after the opportunity scan. Monday 04:30 UTC: the week's top three in Telegram.
select cron.schedule('tminus-ideas', '0 2 * * *', $$select public.call_edge('ideas-scout')$$);
select cron.schedule('tminus-ideas-week', '30 4 * * 1', $$select public.call_edge('ideas-scout?run=week')$$);
