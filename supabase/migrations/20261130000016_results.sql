-- After the results date Claude records the outcome: won (accepted) or lost (rejected), with the prize.
alter table tracks add column prize_won_usd numeric, add column award text;

drop function close_track(uuid, text, timestamptz, text);
create function close_track(p_track uuid, p_outcome text, p_results_at timestamptz, p_note text,
                            p_prize_usd numeric default null, p_award text default null)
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
  elsif p_outcome in ('won', 'lost') then
    if tr.status not in ('submitted', 'accepted', 'rejected') then
      raise exception 'only a submitted track can win or lose';
    end if;
    update tracks set status = case when p_outcome = 'won' then 'accepted'::track_status else 'rejected'::track_status end,
                      prize_won_usd = case when p_outcome = 'won' then p_prize_usd end,
                      award = case when p_outcome = 'won' then p_award end,
                      closed_at = now(), updated_at = now()
     where id = p_track;
    update milestones set done_at = coalesce(done_at, now()), evidence = coalesce(p_note, evidence)
     where track_id = p_track and title = 'Results announced';
    return null;
  end if;
  raise exception 'outcome must be submitted, dropped, won or lost';
end $$;

revoke execute on function close_track(uuid, text, timestamptz, text, numeric, text) from public, anon, authenticated;
grant execute on function close_track(uuid, text, timestamptz, text, numeric, text) to service_role;

-- The honest record: how many sent, won, lost, dropped, and the money.
create function track_stats(p_user uuid)
returns table (submitted int, won int, lost int, dropped int, prize_usd numeric)
language sql stable security definer set search_path = public as $$
  select count(*) filter (where status in ('submitted', 'accepted', 'rejected'))::int,
         count(*) filter (where status = 'accepted')::int,
         count(*) filter (where status = 'rejected')::int,
         count(*) filter (where status = 'dropped')::int,
         coalesce(sum(prize_won_usd) filter (where status = 'accepted'), 0)
    from tracks where user_id = p_user;
$$;
revoke execute on function track_stats(uuid) from public, anon, authenticated;
grant execute on function track_stats(uuid) to service_role;
