-- What a model makes of how he lives: one thing said straight, what it is seen from, and changes he can take with one tap.
create table portraits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- In the shape of _shared/portrait.ts. Null while nobody has answered.
  answer jsonb check (jsonb_typeof(answer) = 'object'),
  solver text check (solver in ('claude', 'gemini')),
  tries smallint not null default 0,
  -- Which of the offered changes he took, by their place in the answer.
  used smallint[] not null default '{}' check (cardinality(used) <= 10),
  created_at timestamptz not null default now(),
  done_at timestamptz,
  check ((answer is null) = (done_at is null) and (answer is null) = (solver is null))
);
create index portraits_user_idx on portraits (user_id, created_at desc);
-- One question at a time: a second tap while the first is being answered asks nothing new.
create unique index portraits_open_once on portraits (user_id) where answer is null and tries < 6;
alter table portraits enable row level security;
revoke all on portraits from anon, authenticated;
grant select, delete on portraits to authenticated;
grant insert (id), update (used) on portraits to authenticated;
grant all on portraits to service_role;
create policy portraits_own on portraits for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The Mac had its ten minutes, as with the studies of ideas.
create function asks_waiting()
returns boolean language sql stable security invoker set search_path = public as $$
  select exists (select 1 from studies_to_do())
      or exists (select 1 from portraits where answer is null and tries < 6 and created_at < now() - interval '10 minutes');
$$;
revoke execute on function asks_waiting() from public, anon, authenticated;
grant execute on function asks_waiting() to service_role;
select cron.schedule('life-sort', '*/10 * * * *',
  $$select public.call_edge('life-daily?run=sort') where exists (select 1 from public.notes_to_sort()) or public.asks_waiting()$$);
