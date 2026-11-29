-- Project progress: a track links to a local project folder; a daily check marks steps done with evidence.

alter table tracks add column project_path text, add column checked_at timestamptz;
alter table milestones
  add column source text not null default 'manual' check (source in ('manual', 'rules', 'check')),
  add column evidence text;

-- Apply one check result. Steps match by title, case-insensitive. A step the owner ticked by hand is never
-- unticked by the check; anything else follows the check.
create function apply_progress(p_track uuid, p_project_path text, steps jsonb)
returns table (title text, done boolean, changed boolean)
language plpgsql security definer set search_path = public as $$
declare
  s jsonb;
  m milestones;
  owner uuid;
  want_done boolean;
  next_sort int;
begin
  select t.user_id into owner from tracks t where t.id = p_track;
  if owner is null then raise exception 'track % not found', p_track; end if;

  update tracks set project_path = coalesce(p_project_path, project_path), checked_at = now() where id = p_track;
  select coalesce(max(sort), -1) + 1 into next_sort from milestones where track_id = p_track;

  for s in select * from jsonb_array_elements(steps) loop
    want_done := coalesce((s ->> 'done')::boolean, false);
    select * into m from milestones where track_id = p_track and lower(trim(milestones.title)) = lower(trim(s ->> 'title')) limit 1;
    if m.id is null then
      insert into milestones (user_id, track_id, title, due_at, done_at, sort, source, evidence)
      values (owner, p_track, trim(s ->> 'title'), (s ->> 'due_at')::timestamptz,
              case when want_done then now() end, next_sort, 'check', s ->> 'evidence');
      next_sort := next_sort + 1;
      title := trim(s ->> 'title'); done := want_done; changed := true;
    else
      if m.source = 'manual' and m.done_at is not null then
        want_done := true;
      end if;
      update milestones set
        done_at = case when want_done then coalesce(m.done_at, now()) else null end,
        evidence = coalesce(s ->> 'evidence', m.evidence),
        due_at = coalesce(m.due_at, (s ->> 'due_at')::timestamptz),
        source = case when m.source = 'manual' and m.done_at is not null then 'manual' else 'check' end
      where id = m.id;
      title := m.title; done := want_done; changed := (m.done_at is not null) <> want_done;
    end if;
    return next;
  end loop;
end $$;

revoke execute on function apply_progress(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function apply_progress(uuid, text, jsonb) to service_role;

-- A tick from the app or the bot is a manual decision.
create or replace function mark_manual() returns trigger language plpgsql as $$
begin
  if new.done_at is distinct from old.done_at and current_setting('request.jwt.claims', true)::jsonb ->> 'role' = 'authenticated' then
    new.source := 'manual';
  end if;
  return new;
end $$;
create trigger milestones_manual before update on milestones for each row execute function mark_manual();
