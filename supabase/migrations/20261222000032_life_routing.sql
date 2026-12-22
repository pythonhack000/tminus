-- Life app, third round: notes file themselves under ideas by the words they share, investments by kind,
-- prize payouts with a promised date and partial payments, snoozed cards, post drafts and one view for the week.

-- Notes routed to ideas. The bot writes the reason; a move made in the app is manual by definition.
alter table inbox_notes
  add column routed_by text check (routed_by in ('word', 'thread', 'manual', 'week')),
  add column routed_word text check (char_length(routed_word) <= 60),
  -- Stems of the note's words (route.ts), written by the bot after transcription.
  add column words text[] not null default '{}',
  -- A note typed in the app has no Telegram message; notes are ordered by when they were saved.
  alter column tg_message_id drop not null;
update inbox_notes set routed_by = 'week' where idea_id is not null;
alter table inbox_notes add constraint inbox_notes_routed
  check ((idea_id is null) = (routed_by is null) and (routed_word is null or routed_by = 'word'));
create index inbox_notes_filed_idx on inbox_notes (user_id, created_at desc) where idea_id is not null;

-- What an idea is caught by: the stems of every note filed under it. Kept by the trigger below.
alter table ideas add column words text[] not null default '{}', add column next_due date;

create function inbox_notes_routed()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.idea_id is null then
    new.routed_by := null;
    new.routed_word := null;
  elsif tg_op = 'INSERT' then
    new.routed_by := coalesce(new.routed_by, 'manual');
  elsif new.idea_id is distinct from old.idea_id and new.routed_by is not distinct from old.routed_by then
    -- The app may write only idea_id, so a move without a reason is his own.
    new.routed_by := 'manual';
    new.routed_word := null;
  end if;
  return new;
end $$;
create trigger inbox_notes_routed before insert or update of idea_id, routed_by on inbox_notes
  for each row execute function inbox_notes_routed();

create function life_idea_words(p_idea uuid)
returns void language sql security definer set search_path = public as $$
  update ideas i set words = w.words
    from (select coalesce(array_agg(distinct x order by x), '{}') as words
            from inbox_notes n, unnest(n.words) x where n.idea_id = p_idea) w
   where i.id = p_idea and i.words is distinct from w.words;
$$;

create function inbox_notes_words()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.idea_id is not null then perform life_idea_words(old.idea_id); end if;
  if tg_op in ('INSERT', 'UPDATE') and new.idea_id is not null then perform life_idea_words(new.idea_id); end if;
  return null;
end $$;
create trigger inbox_notes_words after insert or delete or update of idea_id, words on inbox_notes
  for each row execute function inbox_notes_words();
revoke execute on function inbox_notes_routed(), life_idea_words(uuid), inbox_notes_words() from public, anon, authenticated;

-- Investments by kind. Coins, grams and shares have a quantity and a unit price; a business has its current value
-- as the price; a deposit grows by its rate until it ends; stuck money (Payoneer, a card, an unpaid prize) is his
-- but not counted in what the portfolio is worth until he cashes it out.
alter table investments
  drop column value_now,
  drop column valued_on,
  add column kind text not null check (kind in ('crypto', 'gold', 'stock', 'deposit', 'business', 'stuck')),
  add column qty numeric(24, 8) check (qty > 0),
  add column price numeric(20, 8) check (price >= 0),
  -- Every price he typed, one per day: [{"at": "2026-12-22", "price": 97000}]. Written only by the trigger.
  add column marks jsonb not null default '[]' check (jsonb_typeof(marks) = 'array'),
  add column rate numeric(6, 3) check (rate between 0 and 100),
  add column till date,
  alter column invested_on set default (now() at time zone 'Asia/Dushanbe')::date;
alter table investments
  drop constraint investments_currency_check,
  add constraint investments_currency_check check (currency in ('TJS', 'USD')),
  add constraint investments_qty check ((kind in ('crypto', 'gold', 'stock')) = (qty is not null)),
  add constraint investments_price check (kind not in ('deposit', 'stuck') or price is null),
  add constraint investments_deposit check (kind = 'deposit' or (rate is null and till is null)),
  add constraint investments_till check (till is null or till >= invested_on);
grant insert (kind, qty, price, rate, till) on investments to authenticated;
grant update (kind, qty, price, rate, till) on investments to authenticated;

create function investments_mark()
returns trigger language plpgsql set search_path = public as $$
declare
  today text := (now() at time zone 'Asia/Dushanbe')::date::text;
  kept constant int := 400;
begin
  if new.price is not null and (tg_op = 'INSERT' or new.price is distinct from old.price) then
    -- A second price on the same day replaces the first.
    select coalesce(jsonb_agg(m order by n), '[]') into new.marks
      from jsonb_array_elements(new.marks) with ordinality e(m, n)
     where m ->> 'at' <> today;
    new.marks := new.marks || jsonb_build_object('at', today, 'price', new.price);
    if jsonb_array_length(new.marks) > kept then
      select jsonb_agg(m order by n) into new.marks
        from jsonb_array_elements(new.marks) with ordinality e(m, n)
       where n > jsonb_array_length(new.marks) - kept;
    end if;
  end if;
  return new;
end $$;
create trigger investments_mark before insert or update of price on investments
  for each row execute function investments_mark();
revoke execute on function investments_mark() from public, anon, authenticated;

-- "Cashed out": stuck money becomes an income on the day it reached him, minus whatever the platform kept.
create function invest_cash_out(p_investment uuid, p_amount numeric default null, p_on date default null,
                                p_kind text default 'other')
returns uuid
language plpgsql set search_path = public as $$
declare
  inv investments;
  income uuid;
begin
  select * into inv from investments where id = p_investment for update;
  if inv.id is null then raise exception 'investment % not found', p_investment; end if;
  if inv.kind <> 'stuck' then raise exception 'only stuck money is cashed out'; end if;
  insert into incomes (kind, title, amount, currency, received_on, note)
  values (p_kind, inv.title, round(coalesce(p_amount, inv.amount), 2), inv.currency,
          coalesce(p_on, (now() at time zone 'Asia/Dushanbe')::date), inv.note)
  returning id into income;
  delete from investments where id = p_investment;
  return income;
end $$;
revoke execute on function invest_cash_out(uuid, numeric, date, text) from public, anon;
grant execute on function invest_cash_out(uuid, numeric, date, text) to authenticated;

-- A won prize has a promised payout date and may come in parts. Until all of it arrives, totals count what came.
alter table incomes
  add column due_on date,
  add column paid numeric(14, 2) not null default 0 check (paid >= 0);
alter table incomes add constraint incomes_paid_le_amount check (paid <= amount);
grant update (due_on, paid) on incomes to authenticated;

create function life_income_paid(p_income uuid, p_sum numeric, p_on date default null)
returns numeric
language plpgsql set search_path = public as $$
declare
  inc incomes;
  got numeric := round(p_sum, 2);
begin
  select * into inc from incomes where id = p_income for update;
  if inc.id is null then raise exception 'income % not found', p_income; end if;
  if inc.arrived then raise exception 'this money already came in'; end if;
  if got is null or got <= 0 or inc.paid + got > inc.amount then
    raise exception 'a payment is above zero and at most the % still owed', inc.amount - inc.paid;
  end if;
  update incomes
     set paid = paid + got,
         arrived = paid + got = amount,
         received_on = coalesce(p_on, (now() at time zone 'Asia/Dushanbe')::date)
   where id = p_income;
  return inc.amount - inc.paid - got;
end $$;
revoke execute on function life_income_paid(uuid, numeric, date) from public, anon;
grant execute on function life_income_paid(uuid, numeric, date) to authenticated;

-- A card swiped "later" comes back on its day.
create table card_snoozes (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  opportunity_id uuid not null references opportunities on delete cascade,
  until date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);
alter table card_snoozes enable row level security;
revoke all on card_snoozes from anon, authenticated;
grant select, delete on card_snoozes to authenticated;
grant insert (opportunity_id, until), update (opportunity_id, until) on card_snoozes to authenticated;
grant all on card_snoozes to service_role;
create policy card_snoozes_own on card_snoozes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Why he lost, in his words, for the post-mortem post.
alter table tracks add column loss_reason text check (char_length(loss_reason) <= 500);

-- Posts for the content tab. Built from an idea, from a lost track, or from nothing; a blank one is a post idea.
create table post_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null default '' check (char_length(body) <= 8000),
  kind text not null default 'post' check (kind in ('post', 'video', 'review', 'announce')),
  status text not null default 'draft' check (status in ('idea', 'draft', 'ready', 'posted')),
  idea_id uuid references ideas on delete set null,
  track_id uuid references tracks on delete set null,
  copied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index post_drafts_user_idx on post_drafts (user_id, updated_at desc);
create trigger post_drafts_touch before update on post_drafts for each row execute function touch_updated_at();
alter table post_drafts enable row level security;
revoke all on post_drafts from anon, authenticated;
grant select, delete on post_drafts to authenticated;
-- The app names a new post itself (a uuid), so the sheet it opened stays on it after the save.
grant insert (id, body, kind, status, idea_id, track_id, copied_at), update (body, kind, status, idea_id, track_id, copied_at)
  on post_drafts to authenticated;
grant all on post_drafts to service_role;
create policy post_drafts_own on post_drafts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and (idea_id is null or exists (select 1 from ideas i where i.id = idea_id and i.user_id = (select auth.uid())))
              and (track_id is null or exists (select 1 from tracks t where t.id = track_id and t.user_id = (select auth.uid()))));

-- Same as 031, with partial payments: a prize that started to come in is his record, like one that fully arrived.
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
    values (new.user_id, 'prize', left(label, 120), new.prize_won_usd, 'USD', (coalesce(new.closed_at, now()) at time zone 'Asia/Dushanbe')::date, new.id, false)
    on conflict (track_id) where track_id is not null
    do update set amount = excluded.amount, title = excluded.title where not incomes.arrived and incomes.paid = 0;
    update life_events set amount = new.prize_won_usd, currency = 'USD' where kind = 'won' and ref = new.id;
  elsif tg_op = 'UPDATE' then
    delete from incomes where track_id = new.id and kind = 'prize' and user_id = new.user_id and not arrived and paid = 0;
  end if;
  return null;
end $$;

-- Same as 031, plus the reason for a loss, and the lock now holds from the first part of a prize.
drop function life_track_move(uuid, text, numeric);
create function life_track_move(
  p_track uuid, p_to text, p_prize_usd numeric default null, p_why text default null, p_due date default null
)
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
  if p_why is not null and p_to <> 'lost' then raise exception 'a reason goes only with a loss'; end if;
  if p_due is not null and p_to <> 'won' then raise exception 'a payout date goes only with a win'; end if;
  -- Cents, like incomes; a prize that rounds to nothing is a win without money.
  prize := nullif(round(p_prize_usd, 2), 0);
  if tr.status = 'accepted'
     and exists (select 1 from incomes where track_id = p_track and kind = 'prize' and (arrived or paid > 0)) then
    raise exception 'the prize already came in; change it in incomes, not on the track';
  end if;

  update tracks
     set status = next_status,
         applied_at = case when p_to = 'submitted' then coalesce(applied_at, now())
                           when p_to in ('won', 'lost') then applied_at end,
         prize_won_usd = case when p_to = 'won' then prize end,
         loss_reason = case when p_to = 'lost' then left(nullif(btrim(p_why), ''), 500) end,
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
  -- The prize income comes from the life_on_track trigger above; the promised day goes on it.
  if p_due is not null then
    update incomes set due_on = p_due where track_id = p_track and kind = 'prize' and not arrived;
  end if;
  return next_status::text;
end $$;
revoke execute on function life_track_move(uuid, text, numeric, text, date) from public, anon;
grant execute on function life_track_move(uuid, text, numeric, text, date) to authenticated;

-- Everything with a date that the content week is built from. The app filters by day.
create view week_events with (security_invoker = true) as
with board as (
  select t.id, t.user_id, t.status, t.applied_at, t.results_at,
         coalesce(ov.fields ->> 'title', o.title) as title,
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as deadline
    from tracks t
    join opportunities o on o.id = t.opportunity_id
    left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = t.user_id
), dated as (
  select user_id, 'deadline'::text as kind, deadline as at, title, null::text as about,
         null::numeric as amount, null::text as currency, id as ref
    from board where status in ('want', 'in_progress', 'drafting', 'ready') and deadline is not null
  union all
  select user_id, 'submitted', applied_at, title, null, null, null, id
    from board where status in ('submitted', 'accepted', 'rejected') and applied_at is not null
  union all
  select user_id, 'results', results_at, title, null, null, null, id
    from board where status = 'submitted' and results_at is not null
  union all
  select user_id, 'payout', due_on::timestamp at time zone 'Asia/Dushanbe', title, null, amount - paid, currency, id
    from incomes where not arrived and due_on is not null
  union all
  select user_id, 'idea_step', next_due::timestamp at time zone 'Asia/Dushanbe', coalesce(next_step, title), title,
         null, null, id
    from ideas where user_id is not null and next_due is not null and status not in ('launched', 'shelved')
)
select dated.*, (at at time zone 'Asia/Dushanbe')::date as day from dated;
revoke all on week_events from anon, authenticated;
grant select on week_events to authenticated;
