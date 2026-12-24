-- Which notes the server tries again: a few times soon after they came, then in the evening for a week. The function asks for the same ones the clock saw.
create function notes_to_sort()
returns setof inbox_notes language sql stable security invoker set search_path = public as $$
  select * from inbox_notes
   where sorted_at is null and created_at < now() - interval '3 minutes'
     and (tries < 6 or (extract(hour from now() at time zone 'Asia/Dushanbe') = 21 and created_at > now() - interval '7 days'));
$$;
revoke execute on function notes_to_sort() from public, anon, authenticated;
grant execute on function notes_to_sort() to service_role;
select cron.schedule('life-sort', '*/10 * * * *',
  $$select public.call_edge('life-daily?run=sort') where exists (select 1 from public.notes_to_sort())$$);

-- «Напомни через час», said without a network, can come here after that hour. The day thing has no next ring then, so she rings now.
create function late_ring()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  update day_items set rings_at = now() where id = new.ref and user_id = new.user_id;
  return null;
end $$;
revoke execute on function late_ring() from public, anon, authenticated;
create trigger note_deeds_late after insert on note_deeds
  for each row when (new.kind = 'task' and new.facts ->> 'late' = 'true') execute function late_ring();
