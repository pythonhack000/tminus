-- He picks a few ideas, and Claude on his Mac studies them: what each is worth, and whether one good thing can be made of them.
create table idea_studies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  idea_ids uuid[] not null check (cardinality(idea_ids) between 1 and 5),
  wish text not null default '' check (char_length(wish) <= 300),
  -- What was found, in the shape of _shared/study.ts. Null while nobody has answered.
  answer jsonb check (jsonb_typeof(answer) = 'object'),
  solver text check (solver in ('claude', 'gemini')),
  tries smallint not null default 0,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  -- The idea he made of it.
  idea_id uuid references ideas on delete set null,
  check ((answer is null) = (done_at is null) and (answer is null) = (solver is null))
);
create index idea_studies_user_idx on idea_studies (user_id, created_at desc);
alter table idea_studies enable row level security;
revoke all on idea_studies from anon, authenticated;
grant select, delete on idea_studies to authenticated;
grant insert (id, idea_ids, wish) on idea_studies to authenticated;
grant all on idea_studies to service_role;
create policy idea_studies_see on idea_studies for select to authenticated using (user_id = (select auth.uid()));
create policy idea_studies_ask on idea_studies for insert to authenticated with check (user_id = (select auth.uid()));
create policy idea_studies_drop on idea_studies for delete to authenticated using (user_id = (select auth.uid()));

-- Puts the idea the study came to into his atlas. Twice gives the same idea.
create function take_study(p_study uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  s idea_studies;
  made uuid;
begin
  select * into s from idea_studies where id = p_study and user_id = auth.uid() for update;
  if s.id is null then raise exception 'no such study'; end if;
  if s.idea_id is not null then return s.idea_id; end if;
  if nullif(btrim(s.answer -> 'mix' ->> 'title'), '') is null then raise exception 'the study came to no idea'; end if;
  insert into ideas (user_id, origin, status, title, pitch, next_step)
  values (s.user_id, 'owner', 'spark', left(btrim(s.answer -> 'mix' ->> 'title'), 120), left(coalesce(s.answer -> 'mix' ->> 'pitch', ''), 2000), left(s.answer -> 'mix' ->> 'first', 300))
  returning id into made;
  update idea_studies set idea_id = made where id = s.id;
  return made;
end $$;
revoke execute on function take_study(uuid) from public, anon;
grant execute on function take_study(uuid) to authenticated;

-- The Mac had its ten minutes. After that the server asks Gemini, a few times.
create function studies_to_do()
returns setof idea_studies language sql stable security invoker set search_path = public as $$
  select * from idea_studies where answer is null and tries < 6 and created_at < now() - interval '10 minutes';
$$;
revoke execute on function studies_to_do() from public, anon, authenticated;
grant execute on function studies_to_do() to service_role;
select cron.schedule('life-sort', '*/10 * * * *',
  $$select public.call_edge('life-daily?run=sort') where exists (select 1 from public.notes_to_sort()) or exists (select 1 from public.studies_to_do())$$);
