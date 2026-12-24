-- A project that lands in the atlas is written into the journal as a project. It used to go in as a new idea,
-- so the day the atlas was filled read as 23 ideas in one day.
alter table life_events drop constraint life_events_kind_check;
alter table life_events add constraint life_events_kind_check
  check (kind in ('took', 'submitted', 'replied', 'interview', 'offer', 'won', 'lost', 'money', 'idea', 'invested', 'project'));

create or replace function life_on_idea()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    delete from life_events where kind in ('idea', 'project') and ref = old.id and user_id = old.user_id;
  elsif tg_op = 'UPDATE' then
    update life_events set title = new.title where kind in ('idea', 'project') and ref = new.id and user_id = new.user_id;
  elsif new.user_id is not null then
    insert into life_events (user_id, kind, at, title, ref)
    values (new.user_id, case when new.project is null then 'idea' else 'project' end, new.created_at, new.title, new.id)
    on conflict (kind, ref) do update set title = excluded.title;
  end if;
  return null;
end $$;

update life_events e set kind = 'project'
  from ideas i where e.kind = 'idea' and i.id = e.ref and i.project is not null;
