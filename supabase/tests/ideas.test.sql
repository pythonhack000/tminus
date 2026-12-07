begin;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'd1@test.local'),
  ('00000000-0000-0000-0000-0000000000d2', 'd2@test.local');
insert into ideas (id, user_id, title) values
  ('94000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1', 'Mine'),
  ('94000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000d2', 'Theirs');

set local role anon;
select throws_ok('select * from ideas', '42501', null, 'anon cannot read ideas');
select throws_ok('select * from idea_sources', '42501', null, 'anon cannot read the source catalogue');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select ok((select count(*) from idea_sources) >= 15, 'the source catalogue is readable');
select ok((select count(*) from ideas where user_id is null) >= 3, 'starter ideas are readable');
select is((select count(*) from ideas where user_id is not null), 1::bigint, 'only own ideas, never another user''s');

select lives_ok($$insert into ideas (user_id, title, pitch) values ('00000000-0000-0000-0000-0000000000d1', 'Barber queue', 'walk-in queue')$$,
  'can add an own idea');
select throws_ok($$insert into ideas (user_id, title) values ('00000000-0000-0000-0000-0000000000d2', 'Planted')$$,
  '42501', null, 'cannot add an idea for someone else');
select throws_ok($$insert into ideas (user_id, title) values (null, 'Fake starter')$$,
  '42501', null, 'cannot add a starter idea');

update ideas set status = 'building' where id = '94000000-0000-0000-0000-000000000001';
select is((select status from ideas where id = '94000000-0000-0000-0000-000000000001'), 'building'::idea_status, 'can change the status of an own idea');

update ideas set title = 'Hijacked' where user_id is null;
reset role;
select is((select count(*) from ideas where user_id is null and title = 'Hijacked'), 0::bigint, 'starter ideas stay read-only');
select is((select title from ideas where id = '94000000-0000-0000-0000-000000000002'), 'Theirs', 'another user''s idea cannot be changed');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select throws_ok($$insert into ideas (user_id, title) values ('00000000-0000-0000-0000-0000000000d1', '   ')$$,
  '23514', null, 'a blank title is refused');
select throws_ok($$select add_idea('00000000-0000-0000-0000-0000000000d1', 'x', '', null)$$,
  '42501', null, 'add_idea is not callable by the app');

reset role;
select add_idea('00000000-0000-0000-0000-0000000000d1', '  Quick one ', null, ' ');
select results_eq($$select user_id, pitch, niche from ideas where title = 'Quick one'$$,
  $$values ('00000000-0000-0000-0000-0000000000d1'::uuid, ''::text, null::text)$$, 'add_idea files a trimmed quick idea for the owner');

select * from finish();
rollback;
