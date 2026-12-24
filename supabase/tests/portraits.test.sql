begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'portrait-a@example.com'), ('00000000-0000-4000-8000-0000000000a2', 'portrait-b@example.com');
insert into portraits (id, user_id) values ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a2');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}';
select lives_ok($$insert into portraits (id) values ('00000000-0000-4000-8000-0000000000b1')$$, 'he asks for a portrait');
select throws_ok($$insert into portraits (id) values ('00000000-0000-4000-8000-0000000000b3')$$, '23505', null, 'a second question waits for the first answer');
select is((select count(*) from portraits), 1::bigint, 'he sees only his own');
select throws_ok($$update portraits set answer = '{}'$$, '42501', null, 'the answer is not his to write');
select throws_ok($$select asks_waiting()$$, '42501', null, 'the queue is for the server');

reset role;
select ok(not asks_waiting(), 'a fresh question is left to the Mac');
update portraits set created_at = now() - interval '11 minutes' where id = '00000000-0000-4000-8000-0000000000b1';
select ok(asks_waiting(), 'after ten minutes the server takes it');
update portraits set answer = '{"say":"x"}', solver = 'gemini', done_at = now() where id = '00000000-0000-4000-8000-0000000000b1';

set local role authenticated;
select lives_ok($$insert into portraits (id) values ('00000000-0000-4000-8000-0000000000b3')$$, 'an answered one lets the next one in');
update portraits set used = '{0}' where id = '00000000-0000-4000-8000-0000000000b1';
select is((select used from portraits where id = '00000000-0000-4000-8000-0000000000b1'), '{0}'::smallint[], 'he marks what he took');

select * from finish();
rollback;
