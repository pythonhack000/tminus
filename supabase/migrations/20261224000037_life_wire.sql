-- The phone and the Mac hear each other at once. One private channel for each user, named after them; nothing sent over it is kept.
create policy life_wire_hears on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and (select realtime.topic()) = 'life:' || (select auth.uid())::text);
create policy life_wire_speaks on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and (select realtime.topic()) = 'life:' || (select auth.uid())::text);
