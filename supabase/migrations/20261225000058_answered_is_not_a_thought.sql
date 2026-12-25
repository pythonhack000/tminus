-- «Что у меня завтра?» stood among his ideas in the wins of the day.
CREATE OR REPLACE FUNCTION public.life_scenes(p_since timestamp with time zone, p_user uuid DEFAULT NULL::uuid)
 RETURNS TABLE(kind text, at timestamp with time zone, title text, cat text, item uuid)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with me as (select coalesce((select auth.uid()), p_user) as id),
  mine as (
    select t.id, o.kind::text as cat, coalesce(ov.fields ->> 'title', o.title) as title
      from tracks t
      join opportunities o on o.id = t.opportunity_id
      left join opportunity_overrides ov on ov.opportunity_id = o.id and ov.user_id = t.user_id
     where t.user_id = (select id from me)
  ),
  steps as (
    select distinct on (m.track_id, (m.done_at at time zone 'Asia/Dushanbe')::date)
           'step' as kind, m.done_at as at, mine.title || ': ' || coalesce(m.ru ->> 't', m.title) as title
      from milestones m join mine on mine.id = m.track_id
     where m.done_at >= p_since
     order by m.track_id, (m.done_at at time zone 'Asia/Dushanbe')::date, m.done_at desc
  )
  select s.kind, s.at, left(s.title, 160), null::text, null::uuid from steps s
  union all
  select case e.kind when 'submitted' then 'sent' when 'won' then 'won' else 'money' end, e.at, left(e.title, 160), case when e.kind = 'money' then 'income' else mine.cat end, null
    from life_events e left join mine on mine.id = e.ref
   where e.user_id = (select id from me) and e.kind in ('submitted', 'won', 'money') and e.at >= p_since
  union all
  select 'won', g.done_at, g.title, null, null from goals g where g.user_id = (select id from me) and g.done_at >= p_since
  union all
  select 'idea', n.created_at, left(n.body, 160), null, null
    from inbox_notes n where n.user_id = (select id from me) and n.transcribed and n.created_at >= p_since
     -- A workout or a payment told by voice is not a thought, nor is a question she has answered.
     and (n.answer is null and not exists (select 1 from note_deeds d where d.note_id = n.id and d.undone_at is null)
       or exists (select 1 from note_deeds d where d.note_id = n.id and d.undone_at is null and d.kind = 'idea'))
  union all
  select s.kind, s.at, left(s.note, 160), case when s.tg_file_id is not null then 'file' end, s.item_id
    from scenes s where s.user_id = (select id from me) and s.at >= p_since;
$function$;
