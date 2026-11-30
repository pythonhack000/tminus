-- After a deadline Claude closes the track: sent (waiting for results) or dropped (and on which step).
alter table tracks add column results_at timestamptz, add column stalled_step text, add column closed_at timestamptz;

create function close_track(p_track uuid, p_outcome text, p_results_at timestamptz, p_note text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  tr tracks;
  stalled text;
begin
  select * into tr from tracks where id = p_track;
  if tr.id is null then raise exception 'track % not found', p_track; end if;

  if p_outcome = 'submitted' then
    update tracks set status = 'submitted', results_at = coalesce(p_results_at, results_at), closed_at = now(), updated_at = now()
     where id = p_track;
    if p_results_at is not null then
      update milestones set due_at = p_results_at where track_id = p_track and title = 'Results announced';
      if not found then
        insert into milestones (user_id, track_id, title, due_at, sort, source, evidence)
        select tr.user_id, p_track, 'Results announced', p_results_at, coalesce(max(sort), -1) + 1, 'rules', p_note
          from milestones where track_id = p_track;
      end if;
    end if;
    return null;
  elsif p_outcome = 'dropped' then
    select title into stalled from milestones where track_id = p_track and done_at is null order by sort, due_at nulls last limit 1;
    update tracks set status = 'dropped', stalled_step = stalled, closed_at = now(), updated_at = now() where id = p_track;
    return stalled;
  end if;
  raise exception 'outcome must be submitted or dropped';
end $$;

revoke execute on function close_track(uuid, text, timestamptz, text) from public, anon, authenticated;
grant execute on function close_track(uuid, text, timestamptz, text) to service_role;

-- The project check needs the closing fields to decide what to close.
drop function bot_tracks(uuid);
create function bot_tracks(p_user uuid)
returns table (id uuid, title text, url text, status track_status, apply_deadline timestamptz,
               project_path text, checked_at timestamptz, milestones jsonb,
               results_at timestamptz, closed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select t.id, coalesce(ov.fields ->> 'title', o.title), o.url, t.status,
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as deadline,
         t.project_path, t.checked_at,
         coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'due_at', m.due_at, 'done_at', m.done_at,
                                                       'evidence', m.evidence, 'source', m.source) order by m.sort, m.due_at)
                   from milestones m where m.track_id = t.id), '[]'::jsonb),
         t.results_at, t.closed_at
  from tracks t
  join opportunities o on o.id = t.opportunity_id
  left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = p_user
  where t.user_id = p_user and t.status in ('want', 'drafting', 'ready', 'submitted', 'in_progress')
  order by deadline nulls last;
$$;
revoke execute on function bot_tracks(uuid) from public, anon, authenticated;
grant execute on function bot_tracks(uuid) to service_role;

-- Where he gives up, for the weekly summary.
create function drop_stats(p_user uuid)
returns table (stalled_step text)
language sql stable security definer set search_path = public as $$
  select coalesce(stalled_step, 'no steps') from tracks where user_id = p_user and status = 'dropped';
$$;
revoke execute on function drop_stats(uuid) from public, anon, authenticated;
grant execute on function drop_stats(uuid) to service_role;
