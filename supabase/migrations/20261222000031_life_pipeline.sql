-- Life app, second part: the whole submission from the phone (stages, draft, outcome) and his investments.

-- The text he is writing for the application, kept with the track until it is pasted into the form.
alter table tracks add column draft text check (char_length(draft) <= 20000);

-- A prize is won weeks before it arrives, if it arrives. Totals and the goal count only money that came in;
-- a typed income has arrived by definition, a prize from a win waits until he marks it.
alter table incomes add column arrived boolean not null default true;
grant update (arrived) on incomes to authenticated;

-- Money he put somewhere, in its own currency. The value is typed by him when he checks it; no feed.
create table investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null check (currency in ('TJS', 'USD', 'RUB', 'EUR')),
  invested_on date not null default current_date,
  value_now numeric(14, 2) check (value_now >= 0),
  valued_on date,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  check ((value_now is null) = (valued_on is null))
);
create index investments_user_idx on investments (user_id, invested_on desc);
alter table investments enable row level security;
revoke all on investments from anon, authenticated;
grant select, delete on investments to authenticated;
grant insert (title, amount, currency, invested_on, value_now, valued_on, note) on investments to authenticated;
grant update (title, amount, currency, invested_on, value_now, valued_on, note) on investments to authenticated;
grant all on investments to service_role;
create policy investments_own on investments for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table life_events drop constraint life_events_kind_check;
alter table life_events add constraint life_events_kind_check
  check (kind in ('took', 'submitted', 'replied', 'interview', 'offer', 'won', 'lost', 'money', 'idea', 'invested'));

create function life_on_investment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    delete from life_events where kind = 'invested' and ref = old.id and user_id = old.user_id;
    return null;
  end if;
  insert into life_events (user_id, kind, at, title, amount, currency, ref)
  values (new.user_id, 'invested', new.invested_on::timestamptz, new.title, new.amount, new.currency, new.id)
  on conflict (kind, ref) do update
    set at = excluded.at, title = excluded.title, amount = excluded.amount, currency = excluded.currency;
  return null;
end $$;
revoke execute on function life_on_investment() from public, anon, authenticated;
create trigger investments_life after insert or update of title, amount, currency, invested_on or delete on investments
  for each row execute function life_on_investment();

-- A track moved. Same as before, plus: a step back takes back what had not really happened, so a mis-tap
-- on "won" followed by "lost" leaves one outcome in the feed, and a submission moved back to the draft is unsent.
create or replace function life_on_track()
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
    if tg_op = 'UPDATE' then
      delete from life_events
       where ref = new.id and user_id = new.user_id
         and ((kind = 'won' and new.status <> 'accepted')
           or (kind = 'lost' and new.status <> 'rejected')
           or (kind = 'submitted' and new.status in ('new', 'want', 'drafting', 'ready', 'in_progress')));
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
    insert into incomes (user_id, kind, title, amount, currency, received_on, track_id, arrived)
    values (new.user_id, 'prize', left(label, 120), new.prize_won_usd, 'USD', coalesce(new.closed_at, now())::date, new.id, false)
    on conflict (track_id) where track_id is not null
    -- Money that came in is his record now; a later move of the track never rewrites it.
    do update set amount = excluded.amount, title = excluded.title where not incomes.arrived;
    update life_events set amount = new.prize_won_usd, currency = 'USD' where kind = 'won' and ref = new.id;
  elsif tg_op = 'UPDATE' then
    delete from incomes where track_id = new.id and kind = 'prize' and user_id = new.user_id and not arrived;
  end if;
  return null;
end $$;

-- The phone moves a submission: want, steps, draft, submitted, then won or lost. Runs as the caller, so RLS
-- keeps it to his own tracks. Returns the status the track now has.
create function life_track_move(p_track uuid, p_to text, p_prize_usd numeric default null)
returns text
language plpgsql set search_path = public as $$
declare
  tr tracks;
  next_status track_status;
  prize numeric;
begin
  select * into tr from tracks where id = p_track;
  if tr.id is null then raise exception 'track % not found', p_track; end if;
  next_status := case p_to
    when 'want' then 'want' when 'steps' then 'in_progress' when 'draft' then 'drafting'
    when 'submitted' then 'submitted' when 'won' then 'accepted' when 'lost' then 'rejected'
  end;
  if next_status is null then raise exception 'stage must be want, steps, draft, submitted, won or lost'; end if;
  if p_to in ('won', 'lost') and tr.status not in ('submitted', 'accepted', 'rejected') then
    raise exception 'only a submitted track can win or lose';
  end if;
  if p_prize_usd is not null and (p_to <> 'won' or p_prize_usd < 0 or p_prize_usd >= 1e9) then
    raise exception 'a prize goes only with a win, from 0 to a billion dollars';
  end if;
  -- Cents, like incomes; a prize that rounds to nothing is a win without money.
  prize := nullif(round(p_prize_usd, 2), 0);
  if tr.status = 'accepted'
     and exists (select 1 from incomes where track_id = p_track and kind = 'prize' and arrived) then
    raise exception 'the prize already came in; change it in incomes, not on the track';
  end if;

  update tracks
     set status = next_status,
         applied_at = case when p_to = 'submitted' then coalesce(applied_at, now())
                           when p_to in ('won', 'lost') then applied_at end,
         prize_won_usd = case when p_to = 'won' then prize end,
         -- Same as close_track: submitting closes the work, an outcome closes the track, a step back reopens it.
         closed_at = case when p_to in ('won', 'lost') then now() when p_to = 'submitted' then coalesce(closed_at, now()) end,
         updated_at = now()
   where id = p_track;

  -- The two steps follow the stage both ways: a step back unticks what had not happened yet.
  update milestones
     set done_at = case when p_to in ('submitted', 'won', 'lost') then coalesce(done_at, now()) end
   where track_id = p_track and title = 'Application sent';
  update milestones
     set done_at = case when p_to in ('won', 'lost') then coalesce(done_at, now()) end
   where track_id = p_track and title = 'Results announced';
  return next_status::text;
end $$;
revoke execute on function life_track_move(uuid, text, numeric) from public, anon;
grant execute on function life_track_move(uuid, text, numeric) to authenticated;
