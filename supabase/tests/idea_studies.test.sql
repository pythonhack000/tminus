begin;
select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'a2@test.local');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok($$insert into idea_studies (id, idea_ids, wish) values ('00000000-0000-0000-0000-00000000b001', array[gen_random_uuid(), gen_random_uuid()], 'без денег')$$, 'he asks');
select throws_ok($$insert into idea_studies (idea_ids) values (array_fill(gen_random_uuid(), array[6]))$$, '23514', null, 'six at once is a heap');
select lives_ok($$insert into idea_studies (id, idea_ids) values ('00000000-0000-0000-0000-00000000b002', '{}')$$, 'with none given he asks for a new one');
select throws_ok($$insert into idea_studies (idea_ids, answer) values (array[gen_random_uuid()], '{}')$$, '42501', null, 'the answer is not his to write');
select throws_ok($$update idea_studies set answer = '{}'$$, '42501', null, 'nor to change');
select throws_ok($$select take_study('00000000-0000-0000-0000-00000000b001')$$, 'P0001', null, 'an unfinished study gives no idea');

reset role;
select is((select count(*)::int from studies_to_do()), 0, 'the Mac has its ten minutes first');
update idea_studies set created_at = now() - interval '11 minutes';
select is((select count(*)::int from studies_to_do()), 1, 'then the server takes it, and the new one still waits for the Mac');
update idea_studies set taken_at = now() - interval '5 minutes';
select is((select count(*)::int from studies_to_do()), 0, 'what the Mac has on the anvil is not touched');
update idea_studies set taken_at = now() - interval '31 minutes';
select is((select count(*)::int from studies_to_do()), 1, 'unless it fell asleep over it');
update idea_studies set done_at = now(), solver = 'claude', answer = '{"say":"да","mix":{"title":"Торты по абонементу","pitch":"Раз в месяц","first":"Спроси троих"}}';
select is((select count(*)::int from studies_to_do()), 0, 'an answered one is left alone');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is((select count(*)::int from idea_studies), 0, 'nobody else sees it');
select throws_ok($$select take_study('00000000-0000-0000-0000-00000000b001')$$, 'P0001', null, 'nor takes it');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is(take_study('00000000-0000-0000-0000-00000000b001'), take_study('00000000-0000-0000-0000-00000000b001'), 'taken twice it is one idea');
select results_eq($$select title, status::text, next_step from ideas where user_id = '00000000-0000-0000-0000-0000000000a1'$$, $$values ('Торты по абонементу', 'spark', 'Спроси троих')$$, 'and it is a spark with a first step');

select * from finish();
rollback;
