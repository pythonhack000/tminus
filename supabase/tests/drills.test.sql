begin;
select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f3', 'f3@test.local'), ('00000000-0000-0000-0000-0000000000f4', 'f4@test.local');
insert into inbox_notes (id, user_id, kind, body)
select ('00000000-0000-0000-0000-00000000fa0' || n)::uuid, '00000000-0000-0000-0000-0000000000f3', 'text', 'x' from generate_series(1, 5) n;
create temp table t as select (now() at time zone 'Asia/Dushanbe')::date as today;
create function pg_temp.say(n int, deed jsonb) returns jsonb language sql as $$
  select tell_note('00000000-0000-0000-0000-0000000000f3', ('00000000-0000-0000-0000-00000000fa0' || n)::uuid, 'gemini', jsonb_build_array(deed)) $$;
create function pg_temp.seen(plus int) returns text language sql as $$
  select string_agg(concat_ws(' ', d ->> 'spot', d ->> 'words', d ->> 'done'), ', ') from jsonb_array_elements(move_board((select today from t) + plus, '00000000-0000-0000-0000-0000000000f3') -> 'drills') d $$;

select is(pg_temp.seen(0), null, 'nothing said, nothing there');
select lives_ok($$select pg_temp.say(1, jsonb_build_object('kind', 'drill', 'title', 'Отжимания 20', 'facts', jsonb_build_object('spot', 'asr', 'done', true, 'day', (select today from t))))$$, 'he says what he did after a prayer');
select is(pg_temp.seen(0), 'asr Отжимания 20 true', 'and it stands in the day');
select ok(exists (select 1 from day_marks where user_id = '00000000-0000-0000-0000-0000000000f3' and what = 'asr+'), 'the set is ticked');
select is(pg_temp.seen(8), null, 'a week later the board lets it go');
select lives_ok($$select pg_temp.say(2, '{"kind":"drill","title":"Пресс 30","facts":{"spot":"all"}}'), pg_temp.say(3, '{"kind":"drill","title":"Пресс 40","facts":{"spot":"all"}}')$$, 'he says how it goes from now on, twice');
select is(pg_temp.seen(8), 'all Пресс 40 false', 'the last word holds');
select pg_temp.say(4, jsonb_build_object('kind', 'drill', 'title', 'Футбол час', 'facts', jsonb_build_object('spot', 'body', 'done', true, 'day', (select today from t))));
select is((select count(*)::int from scenes where user_id = '00000000-0000-0000-0000-0000000000f3' and kind = 'body' and note = 'Футбол час'), 1, 'his words close the workout');

select is((select bool_and(untell(id, '00000000-0000-0000-0000-0000000000f3')) from note_deeds), true, 'all of it can be taken back');
select is((select (select count(*) from drills) + (select count(*) from day_marks where what = 'asr+') + (select count(*) from scenes where note = 'Футбол час'))::int, 0, 'and nothing is left');

select * from finish();
rollback;
