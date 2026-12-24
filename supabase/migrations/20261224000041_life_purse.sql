-- An investment remembers whose money it was: taken out of what he earned here, or his own from before.
alter table investments add column source text not null default 'own' check (source in ('income', 'own'));
grant insert (source), update (source) on investments to authenticated;

create or replace function tell_note(p_user uuid, p_note uuid, p_by text, p_deeds jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  d record;
  f jsonb;
  made uuid;
  today date := (now() at time zone 'Asia/Dushanbe')::date;
begin
  update inbox_notes set sorted_at = now(), sorted_by = p_by where id = p_note and user_id = p_user and sorted_at is null;
  if not found then return null; end if;
  for d in select x.kind, x.title, coalesce(x.facts, '{}') as facts from jsonb_to_recordset(p_deeds) as x(kind text, title text, facts jsonb) loop
    f := d.facts;
    made := null;
    case d.kind
      when 'task' then
        insert into day_items (user_id, title, days, on_day, at_time)
        values (p_user, left(d.title, 80), (select array_agg(v::smallint) from jsonb_array_elements_text(f -> 'days') v), (f ->> 'day')::date, (f ->> 'time')::time)
        returning id into made;
      when 'done' then
        if f ? 'step' then
          update milestones set done_at = now(), source = 'manual'
           where id = (f ->> 'step')::uuid and user_id = p_user and done_at is null returning id into made;
        elsif f ? 'item' then
          insert into scenes (user_id, kind, note, item_id)
          select p_user, 'own', left(i.title, 300), i.id from day_items i where i.id = (f ->> 'item')::uuid and i.user_id = p_user
          on conflict do nothing returning id into made;
        else
          insert into scenes (user_id, kind)
          select p_user, f ->> 'habit'
           where not exists (select 1 from scenes s where s.user_id = p_user and s.kind = f ->> 'habit' and (s.at at time zone 'Asia/Dushanbe')::date = today)
          returning id into made;
        end if;
      when 'step' then
        insert into milestones (user_id, track_id, title, due_at, sort, source, ru)
        select p_user, t.id, d.title, ((f ->> 'day')::date + time '23:59') at time zone 'Asia/Dushanbe',
               coalesce((select max(m.sort) + 1 from milestones m where m.track_id = t.id), 0), 'manual', jsonb_build_object('t', d.title)
          from tracks t where t.id = (f ->> 'track')::uuid and t.user_id = p_user
        returning id into made;
      when 'income' then
        insert into incomes (user_id, kind, title, amount, currency, received_on)
        values (p_user, f ->> 'from', left(d.title, 120), (f ->> 'amount')::numeric, f ->> 'currency', coalesce((f ->> 'day')::date, today))
        returning id into made;
      when 'invest' then
        insert into investments (user_id, kind, title, amount, currency, source, qty, price)
        values (p_user, f ->> 'what', left(d.title, 120), (f ->> 'amount')::numeric, f ->> 'currency', coalesce(f ->> 'source', 'own'), (f ->> 'qty')::numeric,
                (f ->> 'amount')::numeric / (f ->> 'qty')::numeric)
        returning id into made;
      when 'idea' then
        insert into ideas (user_id, origin, status, title, pitch)
        values (p_user, 'owner', 'spark', left(d.title, 120), coalesce(f ->> 'pitch', '')) returning id into made;
        update inbox_notes set idea_id = made, routed_by = 'sense', project = left(d.title, 80) where id = p_note and idea_id is null;
      when 'post' then
        insert into post_drafts (user_id, body) values (p_user, f ->> 'text') returning id into made;
    end case;
    if made is not null then
      insert into note_deeds (user_id, note_id, kind, ref, title, facts) values (p_user, p_note, d.kind, made, left(d.title, 160), f);
    end if;
  end loop;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'ref', n.ref, 'title', n.title, 'facts', n.facts, 'undone', false)
                                    order by n.created_at), '[]'::jsonb) from note_deeds n where n.note_id = p_note);
end $$;
