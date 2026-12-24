begin;
select plan(18);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'c1@test.local'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@test.local');
insert into goals (id, user_id, title, by_day) values
  ('00000000-0000-0000-0000-00000000c301', '00000000-0000-0000-0000-0000000000c1', 'IELTS', '2027-05-31'),
  ('00000000-0000-0000-0000-00000000c302', '00000000-0000-0000-0000-0000000000c1', 'Машина', null);
insert into day_items (id, user_id, title, days, on_day, at_time, goal_id) values
  ('00000000-0000-0000-0000-00000000c401', '00000000-0000-0000-0000-0000000000c1', 'Английский', '{0,1}', null, '07:00', '00000000-0000-0000-0000-00000000c301'),
  ('00000000-0000-0000-0000-00000000c402', '00000000-0000-0000-0000-0000000000c1', 'Встреча', null, '2027-01-10', '15:00', null),
  ('00000000-0000-0000-0000-00000000c403', '00000000-0000-0000-0000-0000000000c1', 'Чтение', '{2}', null, null, '00000000-0000-0000-0000-00000000c302'),
  ('00000000-0000-0000-0000-00000000c404', '00000000-0000-0000-0000-0000000000c2', 'Чужое', '{2}', null, null, null);
insert into inbox_notes (id, user_id, kind, body) values ('00000000-0000-0000-0000-00000000c501', '00000000-0000-0000-0000-0000000000c1', 'text', 'поменяй');
insert into scenes (user_id, kind, note, item_id) values ('00000000-0000-0000-0000-0000000000c1', 'own', 'Чтение', '00000000-0000-0000-0000-00000000c403');
create temp table before as select id, title, days, on_day, at_time, goal_id, rings_at from day_items where user_id = '00000000-0000-0000-0000-0000000000c1';

create temp table told as select tell_note('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000c501', 'gemini', '[
  {"kind":"change","title":"Английский","facts":{"item":"00000000-0000-0000-0000-00000000c401","set":{"time":"08:00"}}},
  {"kind":"change","title":"Встреча","facts":{"item":"00000000-0000-0000-0000-00000000c402","set":{"days":[4],"time":null,"title":"Встреча с Фирузом"}}},
  {"kind":"change","title":"IELTS","facts":{"goal":"00000000-0000-0000-0000-00000000c301","set":{"day":"2027-08-31"}}},
  {"kind":"drop","title":"Чтение","facts":{"item":"00000000-0000-0000-0000-00000000c403"}},
  {"kind":"drop","title":"Чужое","facts":{"item":"00000000-0000-0000-0000-00000000c404"}}
]') as deeds;
select is((select jsonb_array_length(deeds) from told), 4, 'what is not his is not touched and not told');
select is((select at_time from day_items where title = 'Английский'), '08:00'::time, 'the hour is moved');
select is((select days from day_items where title = 'Английский'), '{0,1}'::smallint[], 'and the days stay');
select is((select days from day_items where title = 'Встреча с Фирузом'), '{4}'::smallint[], 'one day became a day of the week, under a new name');
select is((select num_nonnulls(on_day, at_time, rings_at) from day_items where title = 'Встреча с Фирузом'), 0, 'without the old day, the hour and the ring');
select is((select by_day from goals where title = 'IELTS'), '2027-08-31'::date, 'a goal moves too');
select is((select count(*)::int from day_items where title = 'Чтение'), 0, 'the dropped one is gone');
select is((select count(*)::int from day_items where title = 'Чужое'), 1, 'the stranger''s is there');
select ok((select bool_and(facts ? 'was') from note_deeds), 'each remembers what it was');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select bool_and(untell(id)) from note_deeds), true, 'all of it can be put back');
reset role;
select is((select count(*)::int from (select id, title, days, on_day, at_time, goal_id, rings_at from day_items where user_id = '00000000-0000-0000-0000-0000000000c1' except select * from before) x), 0, 'every thing is as it was, the ring too');
select is((select count(*)::int from day_items where user_id = '00000000-0000-0000-0000-0000000000c1'), 3, 'and none is missing');
select is((select item_id from scenes where note = 'Чтение'), '00000000-0000-0000-0000-00000000c403'::uuid, 'what he did for it counts again');
select is((select by_day from goals where title = 'IELTS'), '2027-05-31'::date, 'and the goal');

insert into inbox_notes (id, user_id, kind, body) values ('00000000-0000-0000-0000-00000000c502', '00000000-0000-0000-0000-0000000000c1', 'text', 'не хочу машину');
select lives_ok($$select tell_note('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000c502', 'gemini', '[{"kind":"drop","title":"Машина","facts":{"goal":"00000000-0000-0000-0000-00000000c302"}}]')$$, 'a goal can be dropped');
select is((select goal_id from day_items where title = 'Чтение'), null, 'its thing stays, on its own');
select is((select untell(id, '00000000-0000-0000-0000-0000000000c1') from note_deeds where title = 'Машина'), true, 'and put back');
select is((select goal_id from day_items where title = 'Чтение'), '00000000-0000-0000-0000-00000000c302'::uuid, 'with the thing that led to it');

select * from finish();
rollback;
