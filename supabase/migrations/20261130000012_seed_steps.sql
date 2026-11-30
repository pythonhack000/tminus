-- 1. The nightly check passes keep_done: it may tick steps but never untick what an agent reported.
-- 2. seed_steps gives a newly joined opportunity a template plan with due dates counted back from its deadline.

drop function apply_progress(uuid, text, jsonb);
create or replace function apply_progress(p_track uuid, p_project_path text, steps jsonb, p_keep_done boolean default false)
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
      if m.done_at is not null and (m.source = 'manual' or p_keep_done) then
        want_done := true;
      end if;
      update milestones set
        done_at = case when want_done then coalesce(m.done_at, now()) else null end,
        evidence = coalesce(s ->> 'evidence', m.evidence),
        due_at = coalesce((s ->> 'due_at')::timestamptz, m.due_at),
        source = case when m.source = 'manual' and m.done_at is not null then 'manual' else 'check' end
      where id = m.id;
      title := m.title; done := want_done; changed := (m.done_at is not null) <> want_done;
    end if;
    return next;
  end loop;
end $$;

revoke execute on function apply_progress(uuid, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function apply_progress(uuid, text, jsonb, boolean) to service_role;

create function step_template(k opp_kind)
returns table (title text, hours_before int)
language sql immutable as $$
  select t.title, t.hours_before from (values
    ('hackathon'::opp_kind, 1, 'Rules read and plan', 168),
    ('hackathon', 2, 'Working MVP', 72),
    ('hackathon', 3, 'Demo video', 36),
    ('hackathon', 4, 'Description, repo and README', 24),
    ('hackathon', 5, 'Submitted', 6),
    ('job', 1, 'Requirements checked', 120),
    ('job', 2, 'CV tailored', 72),
    ('job', 3, 'Cover letter', 36),
    ('job', 4, 'Application sent', 12),
    ('internship', 1, 'Requirements checked', 120),
    ('internship', 2, 'CV tailored', 72),
    ('internship', 3, 'Cover letter', 36),
    ('internship', 4, 'Application sent', 12)
  ) as t(kind, n, title, hours_before)
  where t.kind = k
  union all
  -- Schools, fellowships, courses, conferences and anything else: an application with documents.
  select t.title, t.hours_before from (values
    (1, 'Requirements checked', 168),
    (2, 'Documents and motivation letter', 72),
    (3, 'Application sent', 12)
  ) as t(n, title, hours_before)
  where k not in ('hackathon', 'job', 'internship')
$$;

-- Returns how many steps were added; a track that already has steps is left alone.
create function seed_steps(p_opportunity uuid, p_user uuid default null)
returns int
language plpgsql security definer set search_path = public as $$
declare
  who uuid := coalesce((select auth.uid()), p_user);
  tr tracks;
  opp_kind_v opp_kind;
  deadline timestamptz;
  added int;
begin
  if who is null then raise exception 'no user'; end if;
  select * into tr from tracks where opportunity_id = p_opportunity and user_id = who;
  if tr.id is null or exists (select 1 from milestones where track_id = tr.id) then return 0; end if;

  select o.kind,
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end
    into opp_kind_v, deadline
    from opportunities o
    left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = who
   where o.id = p_opportunity;

  insert into milestones (user_id, track_id, title, due_at, sort, source)
  select who, tr.id, s.title,
         case when deadline - make_interval(hours => s.hours_before) > now() then deadline - make_interval(hours => s.hours_before) end,
         row_number() over (order by s.hours_before desc) - 1, 'rules'
    from step_template(opp_kind_v) s;
  get diagnostics added = row_count;
  return added;
end $$;

revoke execute on function seed_steps(uuid, uuid) from public, anon;
grant execute on function seed_steps(uuid, uuid) to authenticated, service_role;
