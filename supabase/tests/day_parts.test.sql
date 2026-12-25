begin;
select plan(14);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local');
insert into day_items (id, user_id, title, days, part, minutes) values
  ('00000000-0000-0000-0000-00000000f401', '00000000-0000-0000-0000-0000000000f1', 'Книга', '{0,1,2,3,4,5,6}', 'bed', 20);
insert into day_marks (user_id, day, what) values
  ('00000000-0000-0000-0000-0000000000f1', '2026-12-28', 'asr'), ('00000000-0000-0000-0000-0000000000f1', '2026-12-28', 'asr+');
insert into inbox_notes (id, user_id, kind, body) values
  ('00000000-0000-0000-0000-00000000f501', '00000000-0000-0000-0000-0000000000f1', 'text', 'арабский после шома'),
  ('00000000-0000-0000-0000-00000000f502', '00000000-0000-0000-0000-0000000000f1', 'text', 'книгу утром');

select throws_ok($$insert into day_items (user_id, title, days, part) values ('00000000-0000-0000-0000-0000000000f1', 'x', '{0}', 'noon')$$, '23514', null, 'a part of the day is one of the known');
select throws_ok($$insert into day_marks (user_id, day, what) values ('00000000-0000-0000-0000-0000000000f1', '2026-12-28', 'desk+')$$, '23514', null, 'a set follows a prayer');
select lives_ok($$insert into move_calls (user_id, day, slot, key) values ('00000000-0000-0000-0000-0000000000f1', '2026-12-28', 'maghrib+', 'body')$$, 'she can write twice in one part');

create temp table b as select move_board('2026-12-28', '00000000-0000-0000-0000-0000000000f1') as board;
select is((select board #>> '{items,0,part}' from b), 'bed', 'the board knows where it stands');
select is((select (board #>> '{items,0,min}')::int from b), 20, 'and how long it takes');
select is((select (board ->> 'prayed')::int from b), 1, 'a set is not a prayer');
select is((select board -> 'marks' from b), '["asr", "asr+"]'::jsonb, 'but it is seen');

create temp table told as select tell_note('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f501', 'gemini', '[{"kind":"task","title":"Арабский","facts":{"days":[0,1],"part":"maghrib","min":20}}]') as deeds;
select is((select part || minutes from day_items where title = 'Арабский'), 'maghrib20', 'told by voice, it stands where he said');
select lives_ok($$select tell_note('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f502', 'gemini', '[{"kind":"change","title":"Книга","facts":{"item":"00000000-0000-0000-0000-00000000f401","set":{"part":"fajr"}}}]')$$, 'and can be moved');
select is((select part || minutes from day_items where title = 'Книга'), 'fajr20', 'the minutes stay');
select is((select untell(id, '00000000-0000-0000-0000-0000000000f1') from note_deeds where kind = 'change'), true, 'taken back');
select is((select part || minutes from day_items where title = 'Книга'), 'bed20', 'it stands where it stood');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select is((select whats from prayed_days('2026-12-01')), array['asr'], 'the history counts prayers only');
reset role;
select ok(not has_function_privilege('anon', 'public.tell_note(uuid, uuid, text, jsonb)', 'execute'), 'nobody without an account can tell her anything');

select * from finish();
rollback;
