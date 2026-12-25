begin;
select plan(4);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local');
insert into opportunities (id, kind, title, url) values ('00000000-0000-0000-0000-00000000f001', 'internship', 'Lab', 'https://lab.test/');
insert into tracks (id, user_id, opportunity_id, status) values ('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f001', 'in_progress');
insert into milestones (user_id, track_id, title, due_at, minutes, sort, done_at) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f002', 'Ask', '2026-12-26 23:59+05', 10, 0, null),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f002', 'Was', '2026-12-20 23:59+05', null, 1, null),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f002', 'Done', '2026-12-20 23:59+05', null, 2, now()),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f002', 'Later', '2026-12-28 23:59+05', null, 3, null),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f002', 'Some day', null, null, 4, null);
create temp table b as select move_board('2026-12-26', '00000000-0000-0000-0000-0000000000f1') -> 'tracks' -> 0 as t;
select is((select jsonb_path_query_array(t, '$.due[*].title') from b), '["Was", "Ask"]'::jsonb, 'steps whose day has come, the oldest first');
select is((select t #>> '{due,1,min}' from b), '10', 'with their length');
select is((select t #>> '{due,1,on}' from b), '2026-12-26', 'and the day as he counts it');
select is((select t #>> '{step,title}' from b), 'Was', 'the next one is still the next one');
select * from finish();
rollback;
