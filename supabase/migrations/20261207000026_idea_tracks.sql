-- Ideas leave Spark: a demand check (owners asked, owners who said yes) gates Building, and "Start building" turns an
-- idea into a T-minus track with dated steps, so the bot reminds about it like any hackathon plan.
-- The atlas holds no emoji: a check rejects them in every text column.

-- 1. Demand check. Building needs three owners who said yes; the database refuses it otherwise.
alter table ideas
  add column owners_asked int not null default 0 check (owners_asked >= 0),
  add column owners_yes int not null default 0 check (owners_yes >= 0),
  add constraint ideas_yes_within_asked check (owners_yes <= owners_asked),
  add column opportunity_id uuid references opportunities on delete set null;

create function demand_gate()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'building' and (tg_op = 'INSERT' or old.status is distinct from 'building') and new.owners_yes < 3 then
    raise exception 'Talk to at least 3 owners first: % of 3 said yes', new.owners_yes using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger ideas_demand_gate before insert or update of status, owners_yes on ideas
  for each row execute function demand_gate();

-- 2. Products: his own ideas as tracks. A separate kind keeps them off the public catalogue and the public record.
alter type opp_kind add value if not exists 'product';

create or replace function public_catalogue()
returns table (kind opp_kind, title text, org text, url text, mode opp_mode, location_country text,
               apply_deadline timestamptz, funding opp_funding, prize_usd numeric, themes text[])
language plpgsql stable security definer set search_path = public as $$
begin
  return query
  select o.kind, o.title, o.org, o.url, o.mode, o.location_country, o.apply_deadline, o.funding, o.prize_usd, o.themes
    from opportunities o
   where o.status <> 'closed'
     and o.kind::text <> 'product'
     and (o.apply_deadline is null or o.apply_deadline > now())
     and o.funding is distinct from 'paid'
     and coalesce(o.cost_estimate_usd, 0) <= 0
   order by o.apply_deadline nulls last, o.title
   limit 2000;
end $$;

-- Steps of a product track, as fractions of the time left until launch.
create function product_steps()
returns table (title text, share numeric)
language sql immutable as $$
  values ('Booking core: data model and admin', 0.25::numeric),
         ('Clickable flow in a Telegram Mini App', 0.45),
         ('Working MVP with one real business', 0.70),
         ('Payments and reminders', 0.85),
         ('First 10 real bookings', 1.00)
$$;

-- Returns the opportunity id of the idea's track; a second call returns the same one.
-- The app calls it as the owner; the progress function passes p_user.
create function start_idea_track(p_idea uuid, p_launch timestamptz default null, p_user uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  who uuid := coalesce((select auth.uid()), p_user);
  idea ideas;
  launch timestamptz := coalesce(p_launch, now() + interval '28 days');
  opp_id uuid;
  track_id uuid;
begin
  if who is null then raise exception 'no user'; end if;
  select * into idea from ideas where id = p_idea and user_id = who;
  if idea.id is null then raise exception 'idea not found'; end if;
  if idea.opportunity_id is not null then return idea.opportunity_id; end if;
  if idea.owners_yes < 3 then
    raise exception 'Talk to at least 3 owners first: % of 3 said yes', idea.owners_yes using errcode = 'P0001';
  end if;
  if launch < now() + interval '3 days' then raise exception 'launch date must be at least 3 days ahead'; end if;

  insert into opportunities (kind, title, url, summary, mode, apply_deadline, source, status)
  values ('product', idea.title, 'https://pythonhack000.github.io/tminus/#/ideas/' || idea.id,
          nullif(idea.pitch, ''), 'online', launch, 'idea', 'open')
  returning id into opp_id;
  insert into tracks (user_id, opportunity_id, status, next_step)
  values (who, opp_id, 'in_progress', idea.next_step)
  returning id into track_id;

  insert into milestones (user_id, track_id, title, due_at, done_at, sort, source, evidence)
  values (who, track_id, 'Demand checked with owners', null, now(), 0, 'rules',
          format('%s of %s owners said yes', idea.owners_yes, idea.owners_asked));
  insert into milestones (user_id, track_id, title, due_at, sort, source)
  -- Every step is due at 18:00 Dushanbe on its day, like other T-minus deadlines; the last one is the launch itself.
  select who, track_id, s.title,
         case when s.share = 1 then launch
              else least(launch, (date_trunc('day', (now() + (launch - now()) * s.share) at time zone 'Asia/Dushanbe')
                                  + interval '18 hours') at time zone 'Asia/Dushanbe') end,
         row_number() over (order by s.share), 'rules'
    from product_steps() s;

  update ideas set opportunity_id = opp_id, status = 'building' where id = p_idea;
  return opp_id;
end $$;
revoke execute on function start_idea_track(uuid, timestamptz, uuid) from public, anon;
grant execute on function start_idea_track(uuid, timestamptz, uuid) to authenticated, service_role;

-- 3. No emoji in the atlas. Pictographs, dingbats, arrows-as-emoji and the variation selector are refused.
create function emoji_class()
returns text language sql immutable as $$ select '[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\u2194-\u21AA\u2300-\u23FF\uFE0F]'::text $$;

create function has_emoji(t text)
returns boolean language sql immutable as $$ select coalesce(t ~ emoji_class(), false) $$;

create function strip_emoji(t text)
returns text language sql immutable as $$ select btrim(regexp_replace(t, emoji_class(), '', 'g')) $$;

update ideas set title = strip_emoji(title), pitch = strip_emoji(pitch) where has_emoji(title) or has_emoji(pitch);

alter table ideas add constraint ideas_no_emoji check (not (
  has_emoji(title) or has_emoji(pitch) or has_emoji(niche) or has_emoji(edge) or has_emoji(next_step)
  or has_emoji(signal) or has_emoji(fit) or has_emoji(adaptation)));
alter table idea_sources add constraint idea_sources_no_emoji check (not (has_emoji(name) or has_emoji(note)));
