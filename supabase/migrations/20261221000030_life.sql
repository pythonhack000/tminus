-- Life app: what the bot heard, every income, and one record of real events that the tabs share.

-- Voice notes, photos and text sent to the bot. Written only by the telegram function (service role).
create table inbox_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('voice', 'photo', 'text')),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  project text not null default 'общее' check (char_length(btrim(project)) between 1 and 80),
  -- The atlas idea this note feeds; null while it sits in the inbox.
  idea_id uuid references ideas on delete set null,
  -- False when transcription failed: body is a placeholder and the file id lets it be retried.
  transcribed boolean not null default true,
  tg_message_id bigint not null,
  tg_file_id text,
  duration_s int check (duration_s >= 0),
  created_at timestamptz not null default now(),
  -- Telegram retries a webhook it did not get a 200 for; the same message is filed once.
  unique (user_id, tg_message_id)
);
create index inbox_notes_user_idx on inbox_notes (user_id, created_at desc);
create index inbox_notes_idea_idx on inbox_notes (idea_id) where idea_id is not null;

-- Every income in its own currency. Prize rows come from won tracks through the trigger below.
create table incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('swarm', 'prize', 'job', 'investment', 'other')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null check (currency in ('TJS', 'USD', 'RUB', 'EUR')),
  received_on date not null default (now() at time zone 'Asia/Dushanbe')::date,
  track_id uuid references tracks on delete set null,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index incomes_user_idx on incomes (user_id, received_on desc);
create unique index incomes_track_idx on incomes (track_id) where track_id is not null;

-- Telegram launch data already exchanged for a session. A launch signs in once; a copied one is refused.
create table miniapp_logins (
  hash text primary key,
  at timestamptz not null default now()
);
alter table miniapp_logins enable row level security;
revoke all on miniapp_logins from anon, authenticated;
grant select, insert, delete on miniapp_logins to service_role;

-- One row per real event. The content feed and the score read it; only triggers write it.
create table life_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('took', 'submitted', 'replied', 'interview', 'offer', 'won', 'lost', 'money', 'idea')),
  at timestamptz not null default now(),
  title text not null,
  amount numeric(14, 2),
  currency text,
  ref uuid not null,
  unique (kind, ref)
);
create index life_events_user_idx on life_events (user_id, at desc);

alter table inbox_notes enable row level security;
alter table incomes enable row level security;
alter table life_events enable row level security;
revoke all on inbox_notes, incomes, life_events from anon, authenticated;
grant select, delete on inbox_notes to authenticated;
grant select, delete on incomes to authenticated;
grant insert (kind, title, amount, currency, received_on, note) on incomes to authenticated;
grant update (kind, title, amount, currency, received_on, note) on incomes to authenticated;
grant select on life_events to authenticated;
grant all on inbox_notes, incomes, life_events to service_role;

create policy inbox_notes_own on inbox_notes for select to authenticated using (user_id = (select auth.uid()));
create policy inbox_notes_delete on inbox_notes for delete to authenticated using (user_id = (select auth.uid()));
grant update (idea_id) on inbox_notes to authenticated;
create policy inbox_notes_attach on inbox_notes for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and (idea_id is null or exists (select 1 from ideas i where i.id = idea_id and i.user_id = (select auth.uid()))));
create policy incomes_own on incomes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy life_events_own on life_events for select to authenticated using (user_id = (select auth.uid()));

-- Title of an opportunity as its owner sees it (the override wins).
create function life_track_title(p_opportunity uuid, p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(ov.fields ->> 'title', o.title)
    from opportunities o
    left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = p_user
   where o.id = p_opportunity;
$$;

-- A track moved: record what happened, and keep its prize in incomes.
create function life_on_track()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  label text := life_track_title(new.opportunity_id, new.user_id);
  happened text;
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    happened := case
      when new.status in ('want', 'drafting', 'ready', 'in_progress') then 'took'
      when new.status = 'submitted' then 'submitted'
      -- A job offer is recorded once, as the offer below.
      when new.status = 'accepted' and new.response is distinct from 'offer' then 'won'
      when new.status = 'rejected' then 'lost'
    end;
    -- Back to new only happens when a swipe is undone, so the swipe never happened.
    if new.status = 'new' then
      delete from life_events where kind = 'took' and ref = new.id and user_id = new.user_id;
    end if;
    if happened is not null then
      insert into life_events (user_id, kind, title, amount, currency, ref)
      values (new.user_id, happened, label,
              case when happened = 'won' then new.prize_won_usd end, case when happened = 'won' then 'USD' end, new.id)
      on conflict (kind, ref) do nothing;
    end if;
  end if;

  if new.response in ('replied', 'interview', 'offer')
     and (tg_op = 'INSERT' or new.response is distinct from old.response) then
    insert into life_events (user_id, kind, title, ref) values (new.user_id, new.response, label, new.id)
    on conflict (kind, ref) do nothing;
  end if;

  if new.status = 'accepted' and coalesce(new.prize_won_usd, 0) > 0 then
    insert into incomes (user_id, kind, title, amount, currency, received_on, track_id)
    values (new.user_id, 'prize', left(label, 120), new.prize_won_usd, 'USD', coalesce(new.closed_at, now())::date, new.id)
    on conflict (track_id) where track_id is not null
    do update set amount = excluded.amount, title = excluded.title;
    update life_events set amount = new.prize_won_usd, currency = 'USD' where kind = 'won' and ref = new.id;
  elsif tg_op = 'UPDATE' then
    delete from incomes where track_id = new.id and kind = 'prize' and user_id = new.user_id;
  end if;
  return null;
end $$;

-- Undoing a swipe deletes the track; its events go with it.
create function life_on_track_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from life_events
   where ref = old.id and user_id = old.user_id
     and kind in ('took', 'submitted', 'replied', 'interview', 'offer', 'won', 'lost');
  return null;
end $$;

-- Money that is not a prize is its own event; a prize is already the "won" event.
create function life_on_income()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    delete from life_events where kind = 'money' and ref = old.id and user_id = old.user_id;
    return null;
  end if;
  -- A prize that came from a track is already the track's win; one typed in by hand is money like any other.
  if new.kind = 'prize' and new.track_id is not null then
    delete from life_events where kind = 'money' and ref = new.id and user_id = new.user_id;
    return null;
  end if;
  insert into life_events (user_id, kind, at, title, amount, currency, ref)
  values (new.user_id, 'money', new.received_on::timestamptz, new.title, new.amount, new.currency, new.id)
  on conflict (kind, ref) do update
    set at = excluded.at, title = excluded.title, amount = excluded.amount, currency = excluded.currency;
  return null;
end $$;

create function life_on_idea()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    delete from life_events where kind = 'idea' and ref = old.id and user_id = old.user_id;
  elsif new.user_id is not null then
    insert into life_events (user_id, kind, at, title, ref) values (new.user_id, 'idea', new.created_at, new.title, new.id)
    on conflict (kind, ref) do update set title = excluded.title;
  end if;
  return null;
end $$;

revoke execute on function life_track_title(uuid, uuid), life_on_track(), life_on_track_delete(), life_on_income(), life_on_idea()
  from public, anon, authenticated;

create trigger tracks_life after insert or update of status, response, prize_won_usd on tracks
  for each row execute function life_on_track();
create trigger tracks_life_delete after delete on tracks for each row execute function life_on_track_delete();
create trigger incomes_life after insert or update or delete on incomes for each row execute function life_on_income();
create trigger ideas_life after insert or update of title or delete on ideas for each row execute function life_on_idea();

-- The score: real events only, never visits or streaks.
create view life_score with (security_invoker = true) as
select count(*) filter (where kind = 'submitted')::int as submitted,
       count(*) filter (where kind in ('replied', 'interview', 'offer'))::int as replied,
       count(*) filter (where kind in ('won', 'offer'))::int as won
  from life_events
 where user_id = (select auth.uid());
grant select on life_score to authenticated;

-- Backfill from what is already recorded, with the best date each row has.
insert into life_events (user_id, kind, at, title, ref)
select t.user_id, 'took', t.updated_at, life_track_title(t.opportunity_id, t.user_id), t.id
  from tracks t where t.status in ('want', 'drafting', 'ready', 'in_progress')
on conflict (kind, ref) do nothing;

insert into life_events (user_id, kind, at, title, ref)
select t.user_id, 'submitted', coalesce(t.applied_at, t.closed_at, t.updated_at), life_track_title(t.opportunity_id, t.user_id), t.id
  from tracks t where t.status in ('submitted', 'accepted', 'rejected')
on conflict (kind, ref) do nothing;

insert into life_events (user_id, kind, at, title, amount, currency, ref)
select t.user_id, case t.status when 'accepted' then 'won' else 'lost' end, coalesce(t.closed_at, t.updated_at),
       life_track_title(t.opportunity_id, t.user_id),
       case when t.status = 'accepted' then t.prize_won_usd end, case when t.status = 'accepted' then 'USD' end, t.id
  from tracks t
 where t.status = 'rejected' or (t.status = 'accepted' and t.response is distinct from 'offer')
on conflict (kind, ref) do nothing;

insert into life_events (user_id, kind, at, title, ref)
select t.user_id, t.response, coalesce(t.response_at, t.updated_at), life_track_title(t.opportunity_id, t.user_id), t.id
  from tracks t where t.response in ('replied', 'interview', 'offer')
on conflict (kind, ref) do nothing;

insert into incomes (user_id, kind, title, amount, currency, received_on, track_id)
select t.user_id, 'prize', left(life_track_title(t.opportunity_id, t.user_id), 120), t.prize_won_usd, 'USD',
       (coalesce(t.closed_at, t.updated_at) at time zone 'Asia/Dushanbe')::date, t.id
  from tracks t where t.status = 'accepted' and coalesce(t.prize_won_usd, 0) > 0
on conflict (track_id) where track_id is not null do nothing;

insert into life_events (user_id, kind, at, title, ref)
select i.user_id, 'idea', i.created_at, i.title, i.id from ideas i where i.user_id is not null
on conflict (kind, ref) do nothing;

-- His money settings: somoni per dollar (typed by him, no feed) and one goal.
create table life_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  usd_rate numeric(10, 4) check (usd_rate > 0 and usd_rate < 1000),
  -- Somoni for one rouble and one euro. Without a rate, money in that currency stays out of the somoni sums.
  rub_rate numeric(10, 4) check (rub_rate > 0 and rub_rate < 1000),
  eur_rate numeric(10, 4) check (eur_rate > 0 and eur_rate < 1000),
  goal_title text check (char_length(btrim(goal_title)) between 1 and 80),
  goal_amount numeric(14, 2) check (goal_amount > 0),
  goal_currency text check (goal_currency in ('TJS', 'USD')),
  updated_at timestamptz not null default now(),
  check ((goal_amount is null) = (goal_currency is null))
);
create trigger life_settings_touch before update on life_settings for each row execute function touch_updated_at();
alter table life_settings enable row level security;
revoke all on life_settings from anon;
grant select, insert, update on life_settings to authenticated;
grant all on life_settings to service_role;
create policy life_settings_own on life_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The day's portion: up to three opportunities per pile. Ranking lives in _shared/today.ts; the first
-- caller of the day (the morning message or the first open) fixes the portion and everyone else reads it.
create table life_days (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  made_at timestamptz not null default now(),
  primary key (user_id, day)
);
create table daily_picks (
  user_id uuid not null,
  day date not null,
  opportunity_id uuid not null references opportunities on delete cascade,
  pile text not null check (pile in ('hack', 'job', 'intern', 'school', 'grant')),
  rank int not null check (rank between 1 and 3),
  primary key (user_id, day, opportunity_id),
  unique (user_id, day, pile, rank),
  foreign key (user_id, day) references life_days on delete cascade
);
alter table life_days enable row level security;
alter table daily_picks enable row level security;
revoke all on life_days, daily_picks from anon;
grant select, insert on life_days, daily_picks to authenticated;
grant all on life_days, daily_picks to service_role;
create policy life_days_own on life_days for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy daily_picks_own on daily_picks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Runs as the caller: the app can only claim its own day, the bot passes the owner as the service role.
create function claim_today(p_day date, p_picks jsonb, p_user uuid default null)
returns setof daily_picks
language plpgsql set search_path = public as $$
declare
  who uuid := coalesce((select auth.uid()), p_user);
begin
  if who is null then raise exception 'no user'; end if;
  if p_day not between current_date - 1 and current_date + 1 then raise exception 'day % is not today', p_day; end if;
  -- An empty proposal (radar not loaded yet, or nothing worth it) leaves the day open for a later call.
  if jsonb_array_length(coalesce(p_picks, '[]')) > 0 then
    insert into life_days (user_id, day) values (who, p_day) on conflict do nothing;
    if found then
      insert into daily_picks (user_id, day, opportunity_id, pile, rank)
      select who, p_day, (r ->> 'opportunity_id')::uuid, r ->> 'pile', (r ->> 'rank')::int
        from jsonb_array_elements(p_picks) r;
    end if;
  end if;
  return query select * from daily_picks d where d.user_id = who and d.day = p_day order by d.pile, d.rank;
end $$;
revoke execute on function claim_today(date, jsonb, uuid) from public, anon;
grant execute on function claim_today(date, jsonb, uuid) to authenticated, service_role;

-- 08:00 in Dushanbe: today's portion and its message. Sunday 19:00: the week's notes sorted into the atlas.
select cron.schedule('life-morning', '0 3 * * *', $$select public.call_edge('life-daily')$$);
select cron.schedule('life-week-ideas', '0 14 * * 0', $$select public.call_edge('life-daily?run=week')$$);
