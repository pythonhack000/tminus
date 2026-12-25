begin;
select plan(5);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'a2@test.local');
insert into day_marks (user_id, day, what) values
  ('00000000-0000-0000-0000-0000000000a1', '2026-12-24', 'isha'),
  ('00000000-0000-0000-0000-0000000000a1', '2026-12-24', 'fajr'),
  ('00000000-0000-0000-0000-0000000000a1', '2026-12-23', 'asr'),
  ('00000000-0000-0000-0000-0000000000a1', '2026-12-01', 'asr'),
  ('00000000-0000-0000-0000-0000000000a2', '2026-12-24', 'dhuhr');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select results_eq($$select day, whats from prayed_days('2026-12-20') order by day$$,
  $$values ('2026-12-23'::date, '{asr}'::text[]), ('2026-12-24'::date, '{fajr,isha}'::text[])$$, 'a row a day, only his and only since the day asked for');
select lives_ok($$insert into day_marks (day, what) values ('2026-12-23', 'fajr')$$, 'a day gone by can still be marked');
select is((select whats from prayed_days('2026-12-23') where day = '2026-12-23'), '{asr,fajr}'::text[], 'and shows it');
select lives_ok($$delete from day_marks where day = '2026-12-24' and what = 'isha'$$, 'and unmarked');

set local role anon;
select throws_ok($$select * from prayed_days('2026-12-20')$$, '42501', null, 'a stranger does not even ask');

select * from finish();
rollback;
