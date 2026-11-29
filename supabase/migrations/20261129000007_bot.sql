-- Read models for the Telegram bot and the project check (service role only).

-- Untriaged, not ineligible, still open; nearest deadline first, undated last.
create function bot_radar(p_user uuid, p_limit int default 5)
returns table (id uuid, title text, url text, apply_deadline timestamptz, prize_usd numeric, verdict verdict, reason text)
language sql stable security definer set search_path = public as $$
  select o.id, coalesce(ov.fields ->> 'title', o.title), o.url,
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as deadline,
         o.prize_usd, e.verdict, e.reason
  from opportunities o
  left join tracks t on t.opportunity_id = o.id and t.user_id = p_user
  left join eligibility e on e.opportunity_id = o.id and e.user_id = p_user
  left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = p_user
  where t.id is null
    and o.status <> 'closed'
    and coalesce(e.verdict, 'maybe') <> 'no'
    and (o.apply_deadline is null or o.apply_deadline > now())
  order by deadline nulls last
  limit p_limit;
$$;

-- Active tracks with their steps.
create function bot_tracks(p_user uuid)
returns table (id uuid, title text, url text, status track_status, apply_deadline timestamptz,
               project_path text, checked_at timestamptz, milestones jsonb)
language sql stable security definer set search_path = public as $$
  select t.id, coalesce(ov.fields ->> 'title', o.title), o.url, t.status,
         case when ov.fields ? 'apply_deadline' then (ov.fields ->> 'apply_deadline')::timestamptz else o.apply_deadline end as deadline,
         t.project_path, t.checked_at,
         coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'due_at', m.due_at, 'done_at', m.done_at,
                                                       'evidence', m.evidence, 'source', m.source) order by m.sort, m.due_at)
                   from milestones m where m.track_id = t.id), '[]'::jsonb)
  from tracks t
  join opportunities o on o.id = t.opportunity_id
  left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = p_user
  where t.user_id = p_user and t.status in ('want', 'drafting', 'ready', 'submitted', 'in_progress')
  order by deadline nulls last;
$$;

revoke execute on function bot_radar(uuid, int) from public, anon, authenticated;
revoke execute on function bot_tracks(uuid) from public, anon, authenticated;
grant execute on function bot_radar(uuid, int), bot_tracks(uuid) to service_role;
