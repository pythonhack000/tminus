begin;
select plan(24);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'b1@test.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'b2@test.local');
insert into life_settings (user_id, goal_amount, goal_currency, goal_by) values ('00000000-0000-0000-0000-0000000000b1', 20000, 'TJS', '2027-03-01');
insert into goals (id, user_id, title, by_day) values
  ('00000000-0000-0000-0000-00000000b301', '00000000-0000-0000-0000-0000000000b1', 'IELTS 7.5', '2027-06-01'),
  ('00000000-0000-0000-0000-00000000b302', '00000000-0000-0000-0000-0000000000b2', 'Чужая', null);
insert into inbox_notes (id, user_id, kind, body) values
  ('00000000-0000-0000-0000-00000000b501', '00000000-0000-0000-0000-0000000000b1', 'text', 'планы на год'),
  ('00000000-0000-0000-0000-00000000b502', '00000000-0000-0000-0000-0000000000b2', 'text', 'план');

create temp table told as select tell_note('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000b501', 'gemini', jsonb_build_array(
  jsonb_build_object('kind', 'goal', 'title', 'Стажировка в Токио', 'facts', jsonb_build_object('day', '2027-05-01')),
  jsonb_build_object('kind', 'goal', 'title', 'Заработать', 'facts', jsonb_build_object('day', null, 'amount', 50000, 'currency', 'TJS')),
  jsonb_build_object('kind', 'task', 'title', 'Английский', 'facts', jsonb_build_object('days', '[0,2]'::jsonb, 'goal', '00000000-0000-0000-0000-00000000b301', 'toward', 'IELTS 7.5')),
  jsonb_build_object('kind', 'task', 'title', 'Письмо профессору', 'facts', jsonb_build_object('day', '2027-01-10', 'toward', 'Стажировка в Токио')),
  jsonb_build_object('kind', 'task', 'title', 'Не туда', 'facts', jsonb_build_object('day', '2027-01-10', 'goal', '00000000-0000-0000-0000-00000000b302')),
  jsonb_build_object('kind', 'plan', 'title', 'Тренировки', 'facts', '{"area":"body","n":5,"was":3,"base":{"hack":1,"body":3}}'::jsonb),
  jsonb_build_object('kind', 'plan', 'title', 'Съёмки', 'facts', '{"area":"film","n":4,"was":2,"base":{"hack":1,"body":3}}'::jsonb)
)) as deeds;
select is((select jsonb_array_length(deeds) from told), 7, 'a page of plans is seven things');
select is((select by_day from goals where title = 'Стажировка в Токио'), '2027-05-01'::date, 'a goal has its day');
select is((select goal_id from day_items where title = 'Английский'), '00000000-0000-0000-0000-00000000b301'::uuid, 'a thing leads to a goal he had');
select is((select g.title from day_items i join goals g on g.id = i.goal_id where i.title = 'Письмо профессору'), 'Стажировка в Токио', 'and to one from the same note');
select is((select goal_id from day_items where title = 'Не туда'), null, 'never to somebody else''s');
select is((select goal_amount from life_settings where user_id = '00000000-0000-0000-0000-0000000000b1'), 50000.00, 'the money goal is the one the season counts');
select is((select goal_by from life_settings where user_id = '00000000-0000-0000-0000-0000000000b1'), '2027-03-01'::date, 'and keeps its day when he names none');
select is((select week_plan from life_settings where user_id = '00000000-0000-0000-0000-0000000000b1'), '{"hack":1,"body":5,"film":4}'::jsonb, 'two weekly numbers from one note both stand');
select ok(not exists (select 1 from note_deeds where facts ? 'base'), 'the whole plan is not kept beside each');
select lives_ok($$select tell_note('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-00000000b502', 'claude', '[{"kind":"plan","title":"Т","facts":{"area":"body","n":2,"was":3,"base":{"body":3}}}]')$$, 'works before he has any settings');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
insert into scenes (kind, note, item_id) select 'own', title, id from day_items where title = 'Английский';
create temp table board as select move_board((now() at time zone 'Asia/Dushanbe')::date) as b;
select is((select jsonb_agg(g ->> 'title') from board, jsonb_array_elements(b -> 'goals') g), '["Стажировка в Токио", "IELTS 7.5"]'::jsonb, 'the board shows his goals, the nearest first');
select is((select g ->> 'done' from board, jsonb_array_elements(b -> 'goals') g where g ->> 'title' = 'IELTS 7.5'), '1', 'and what was done for each');
select is((select i ->> 'goal' from board, jsonb_array_elements(b -> 'items') i where i ->> 'title' = 'Английский'), '00000000-0000-0000-0000-00000000b301', 'a thing knows its goal');
select throws_ok($$update day_items set goal_id = '00000000-0000-0000-0000-00000000b302' where title = 'Английский'$$, '42501', null, 'the app cannot tie a thing to a stranger''s goal');
select is((select count(*)::int from goals), 2, 'nor see it');
update goals set done_at = now() where title = 'IELTS 7.5';
select is((select count(*)::int from life_scenes(now() - interval '1 day') where kind = 'won' and title = 'IELTS 7.5'), 1, 'a goal reached is a win');
select is((select count(*)::int from jsonb_array_elements(move_board((now() at time zone 'Asia/Dushanbe')::date) -> 'goals') g where g ->> 'at' is not null), 1, 'it stays on the board that day');
select is((select count(*)::int from jsonb_array_elements(move_board((now() at time zone 'Asia/Dushanbe')::date + 1) -> 'goals') g where g ->> 'at' is not null), 0, 'and is gone the next');

select is((select bool_and(untell(id)) from note_deeds), true, 'all of it can be taken back');
select is((select goal_amount from life_settings), 20000.00, 'the old money goal returns');
select is((select week_plan ->> 'body' from life_settings), '3', 'and the old weekly number');
select is((select count(*)::int from goals), 1, 'the new goal is gone');
delete from goals;
select is((select count(*)::int from day_items where goal_id is not null), 0, 'no thing points to a goal that is not there');
select throws_ok($$insert into goals (id, user_id, title) values (gen_random_uuid(), '00000000-0000-0000-0000-0000000000b2', 'Подкинуть')$$, '42501', null, 'a goal is only for himself');
reset role;

select * from finish();
rollback;
