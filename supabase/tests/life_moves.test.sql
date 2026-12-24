begin;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'f2@test.local');
insert into opportunities (id, kind, title, url, apply_deadline) values
  ('00000000-0000-0000-0000-00000000f101', 'hackathon', 'Taken hack', 'https://example.org/f1', now() + interval '3 days'),
  ('00000000-0000-0000-0000-00000000f102', 'job', 'Sent job', 'https://example.org/f2', null);
insert into tracks (id, user_id, opportunity_id, status) values
  ('00000000-0000-0000-0000-00000000f201', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f101', 'want'),
  ('00000000-0000-0000-0000-00000000f202', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f102', 'submitted');
insert into milestones (user_id, track_id, title, sort, done_at) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f201', 'one', 100, now()),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f201', 'two', 101, now() - interval '1 minute'),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000f201', 'three', 102, null);
update milestones set done_at = coalesce(done_at, now() - interval '30 days')
 where track_id = '00000000-0000-0000-0000-00000000f201' and sort < 100;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';

select lives_ok($$insert into scenes (kind, note) values ('body', 'зал')$$, 'he closes a move by hand');
select throws_ok($$insert into scenes (kind) values ('prayer')$$, '23514', null, 'a prayer is never a scene');
select throws_ok($$insert into scenes (kind, tg_file_id) values ('film', 'x')$$, '42501', null, 'only the bot attaches a file');
select throws_ok($$select * from move_calls$$, '42501', null, 'what she sent is not his to read or edit');
select lives_ok($$insert into move_skips (day, key) values (current_date, 'pick:job')$$, 'he waves a move away');

select is((select jsonb_array_length(move_board(current_date) -> 'tracks')), 1, 'only what is taken and not sent is on the board');
select is((select move_board(current_date) #>> '{tracks,0,step,title}'), 'three', 'with its first open step');
select is((select count(*)::int from jsonb_array_elements(move_board(current_date) -> 'scenes') s where s ->> 'kind' = 'step'
            and (s ->> 'at')::timestamptz > now() - interval '1 day'), 1, 'steps closed in one go are one scene');
select is((select s ->> 'cat' from jsonb_array_elements(move_board(current_date) -> 'scenes') s where s ->> 'kind' = 'sent'), 'job', 'what was sent knows its kind');
select is((select move_board(current_date) -> 'skips'), '["pick:job"]'::jsonb, 'today''s refusals are there');

insert into incomes (kind, title, amount, currency) values ('job', 'pay', 100, 'USD');
select is((select move_board(current_date) #>> '{cash,0,currency}'), 'USD', 'money that came in is counted for the season');
select is((select move_board(current_date) -> 'filmed'), 'false'::jsonb, 'nothing is promised on camera yet');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select is((select move_board(current_date, '00000000-0000-0000-0000-0000000000f1') -> 'scenes'), '[]'::jsonb, 'asking for somebody else gives his own empty board');
select is((select count(*)::int from scenes), 0, 'scenes of others are hidden');

select * from finish();
rollback;
