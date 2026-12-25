begin;
select plan(38);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'a2@test.local');
insert into opportunities (id, kind, title, url) values ('00000000-0000-0000-0000-00000000a101', 'job', 'RC Trust', 'https://example.org/a1');
insert into tracks (id, user_id, opportunity_id, status) values
  ('00000000-0000-0000-0000-00000000a201', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a101', 'want');
insert into milestones (id, user_id, track_id, title, sort) values
  ('00000000-0000-0000-0000-00000000a401', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a201', 'Referee', 3);
insert into inbox_notes (id, user_id, kind, body) values
  ('00000000-0000-0000-0000-00000000a501', '00000000-0000-0000-0000-0000000000a1', 'text', 'всё сразу'),
  ('00000000-0000-0000-0000-00000000a502', '00000000-0000-0000-0000-0000000000a1', 'text', 'просто мысль'),
  ('00000000-0000-0000-0000-00000000a503', '00000000-0000-0000-0000-0000000000a1', 'text', 'идея');
insert into inbox_notes (user_id, kind, body, answer) values ('00000000-0000-0000-0000-0000000000a1', 'text', 'что у меня завтра?', 'Завтра препод.');

-- The next moment to ring at. 2026-12-24 is a Thursday, 3 when Monday is 0.
select is(next_ring(null, '2026-12-25', '18:00', '2026-12-24 12:00+05'), '2026-12-25 18:00+05'::timestamptz, 'one day, one ring');
select is(next_ring(null, '2026-12-24', '18:00', '2026-12-24 18:00+05'), null, 'it does not ring twice');
select is(next_ring('{3}', null, '07:00', '2026-12-24 06:00+05'), '2026-12-24 07:00+05'::timestamptz, 'today, if the hour is still ahead');
select is(next_ring('{3}', null, '07:00', '2026-12-24 08:00+05'), '2026-12-31 07:00+05'::timestamptz, 'a week later otherwise');
select is(next_ring('{0,3}', null, null, now()), null, 'no hour, no ring');

create temp table told as select tell_note('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a501', 'gemini', jsonb_build_array(
  jsonb_build_object('kind', 'task', 'title', 'Тренировка', 'facts', jsonb_build_object('day', (now() at time zone 'Asia/Dushanbe')::date + 1, 'time', '18:00')),
  jsonb_build_object('kind', 'task', 'title', 'Английский', 'facts', jsonb_build_object('days', '[0,2]'::jsonb, 'time', '07:00')),
  jsonb_build_object('kind', 'done', 'title', 'Рефери', 'facts', jsonb_build_object('step', '00000000-0000-0000-0000-00000000a401', 'of', 'RC Trust')),
  jsonb_build_object('kind', 'done', 'title', 'Тренировка', 'facts', jsonb_build_object('habit', 'body')),
  jsonb_build_object('kind', 'step', 'title', 'Взять транскрипт', 'facts', jsonb_build_object('track', '00000000-0000-0000-0000-00000000a201', 'of', 'RC Trust', 'day', '2026-12-28')),
  jsonb_build_object('kind', 'income', 'title', 'Сайт', 'facts', jsonb_build_object('from', 'swarm', 'amount', 500, 'currency', 'TJS')),
  jsonb_build_object('kind', 'invest', 'title', 'Биткоин', 'facts', jsonb_build_object('what', 'crypto', 'amount', 100, 'currency', 'USD', 'qty', 0.001, 'source', 'income')),
  jsonb_build_object('kind', 'post', 'title', 'Пост', 'facts', jsonb_build_object('text', 'Как мы взяли второе место'))
)) as deeds;
select is((select jsonb_array_length(deeds) from told), 8, 'one note, eight things');
select is((select rings_at from day_items where title = 'Тренировка'), ((now() at time zone 'Asia/Dushanbe')::date + 1 + time '18:00') at time zone 'Asia/Dushanbe', 'the workout rings at six');
select is((select days from day_items where title = 'Английский'), '{0,2}'::smallint[], 'the one that comes back has its days');
select isnt((select done_at from milestones where title = 'Referee'), null, 'the step is ticked');
select is((select sort from milestones where title = 'Взять транскрипт'), 4, 'a new step goes last');
select is((select count(*)::int from scenes where kind = 'body'), 1, 'the workout is a scene');
select is((select amount from incomes where title = 'Сайт'), 500.00, 'the money is an income');
select is((select price from investments where title = 'Биткоин'), 100000::numeric, 'a coin bought knows its price');
select is((select source from investments where title = 'Биткоин'), 'income', 'and whose money it was');
select is(tell_note('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a501', 'claude', '[]'), null, 'a sorted note is not sorted again');
select is(tell_note('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000a502', 'claude', '[]'), null, 'nor is one of somebody else');

select is((tell_note('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a503', 'claude',
  '[{"kind":"idea","title":"Касса для пекарни","facts":{"pitch":"Считает хлеб"}}]') #>> '{0,kind}'), 'idea', 'an idea is a spark of its own');
select is((select routed_by from inbox_notes where id = '00000000-0000-0000-0000-00000000a503'), 'sense', 'and the note lies in it');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select s ->> 'time' from jsonb_array_elements(move_board((now() at time zone 'Asia/Dushanbe')::date) -> 'items') s where s ->> 'title' = 'Тренировка'), '18:00', 'the board knows the hour');
select is((select count(*)::int from life_scenes(now() - interval '1 day') where kind = 'idea'), 2, 'only thoughts count as thoughts');
select is((select count(*)::int from life_scenes(now() - interval '1 day') where title = 'что у меня завтра?'), 0, 'a question she answered is not a win');
select throws_ok($$select tell_note('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a502', 'claude', '[]')$$, '42501', null, 'the app cannot sort');
select lives_ok($$update day_items set at_time = '19:30' where title = 'Тренировка'$$, 'he can move the hour');

select is((select bool_and(untell(id)) from note_deeds), true, 'everything can be taken back');
select is((select count(*)::int from day_items) + (select count(*)::int from incomes) + (select count(*)::int from investments)
  + (select count(*)::int from post_drafts) + (select count(*)::int from scenes) + (select count(*)::int from ideas where user_id is not null), 0, 'and nothing of it is left');
select is((select done_at from milestones where title = 'Referee'), null, 'the step is open again');
select is((select bool_or(untell(id)) from note_deeds), false, 'once');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is((select count(*)::int from note_deeds), 0, 'what she did for others is hidden');
reset role;

-- The ring: due, once, and not about what is done.
insert into day_items (id, user_id, title, on_day) values
  ('00000000-0000-0000-0000-00000000a301', '00000000-0000-0000-0000-0000000000a1', 'Позвонить', (now() at time zone 'Asia/Dushanbe')::date),
  ('00000000-0000-0000-0000-00000000a302', '00000000-0000-0000-0000-0000000000a1', 'Сделано', (now() at time zone 'Asia/Dushanbe')::date),
  ('00000000-0000-0000-0000-00000000a303', '00000000-0000-0000-0000-0000000000a1', 'Протухло', (now() at time zone 'Asia/Dushanbe')::date);
update day_items set rings_at = now() - interval '1 minute';
update day_items set rings_at = now() - interval '3 hours' where title = 'Протухло';
insert into scenes (user_id, kind, note, item_id) values ('00000000-0000-0000-0000-0000000000a1', 'own', 'Сделано', '00000000-0000-0000-0000-00000000a302');
select results_eq($$select title from life_ring('00000000-0000-0000-0000-0000000000a1')$$, $$values ('Позвонить')$$, 'she rings about what is due and not done');
select is((select count(*)::int from life_ring('00000000-0000-0000-0000-0000000000a1')), 0, 'and only once');
select is((select count(*)::int from day_items where rings_at is not null), 0, 'the late one is not kept either');
select is((select count(*)::int from cron.job where jobname = 'life-ring'), 1, 'she looks at the clock every minute');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
insert into day_marks (user_id, day, what) values ('00000000-0000-0000-0000-0000000000a1', (now() at time zone 'Asia/Dushanbe')::date, 'fajr'), ('00000000-0000-0000-0000-0000000000a1', (now() at time zone 'Asia/Dushanbe')::date, 'asr'), ('00000000-0000-0000-0000-0000000000a1', (now() at time zone 'Asia/Dushanbe')::date - 1, 'fajr');
select is((select move_board((now() at time zone 'Asia/Dushanbe')::date, '00000000-0000-0000-0000-0000000000a1') -> 'prayed'), '2'::jsonb, 'the prayers of the day are counted');

-- An hour that passed while the note was on its way.
insert into inbox_notes (id, user_id, kind, body, created_at, tries) values
  ('00000000-0000-0000-0000-00000000a504', '00000000-0000-0000-0000-0000000000a1', 'text', 'через час', now() - interval '2 hours', 0),
  ('00000000-0000-0000-0000-00000000a505', '00000000-0000-0000-0000-0000000000a1', 'text', 'только что', now(), 0),
  ('00000000-0000-0000-0000-00000000a506', '00000000-0000-0000-0000-0000000000a1', 'text', 'сломана давно', now() - interval '8 days', 6);
select set_eq($$select body from notes_to_sort()$$, $$values ('через час')$$, 'a fresh note and one given up for good are left alone');
select tell_note('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a504', 'claude', jsonb_build_array(
  jsonb_build_object('kind', 'task', 'title', 'Опоздала', 'facts', jsonb_build_object('day', (now() at time zone 'Asia/Dushanbe')::date, 'time', '00:00', 'late', true)),
  jsonb_build_object('kind', 'task', 'title', 'Вовремя', 'facts', jsonb_build_object('day', (now() at time zone 'Asia/Dushanbe')::date + 1, 'time', '18:00'))));
select is((select rings_at from day_items where title = 'Опоздала'), now(), 'she rings about it now');
select is((select rings_at from day_items where title = 'Вовремя'), ((now() at time zone 'Asia/Dushanbe')::date + 1 + time '18:00') at time zone 'Asia/Dushanbe', 'and about the other one at its hour');
select results_eq($$select title from life_ring('00000000-0000-0000-0000-0000000000a1')$$, $$values ('Опоздала')$$, 'the clock finds it within the minute');
select is(has_function_privilege('authenticated', 'notes_to_sort()', 'execute'), false, 'the line of notes is not for the app');
select * from finish();
rollback;
