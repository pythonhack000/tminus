begin;
select plan(8);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@test.local');
insert into opportunities (id, kind, title, url) values ('10000000-0000-0000-0000-000000000001', 'hackathon', 'Kiroween', 'https://progress-test.local/kiro');
insert into tracks (id, user_id, opportunity_id, status) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'in_progress');
insert into milestones (user_id, track_id, title, done_at, source) values
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'Demo video', null, 'check'),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'Blog post', now(), 'manual');

select * from apply_progress('20000000-0000-0000-0000-000000000001', '/Users/bekha/Projects/kiroween-2026', '[
  {"title":"demo video","done":true,"evidence":"media/demo.mp4, 2:41"},
  {"title":"Blog post","done":false,"evidence":"no draft found"},
  {"title":"Devpost submission","done":false,"evidence":"not submitted","due_at":"2026-12-04T22:00:00Z"}
]'::jsonb);

select is((select done_at is not null from milestones where track_id = '20000000-0000-0000-0000-000000000001' and title = 'Demo video'), true, 'check marks a step done');
select is((select evidence from milestones where track_id = '20000000-0000-0000-0000-000000000001' and title = 'Demo video'), 'media/demo.mp4, 2:41', 'evidence stored');
select is((select done_at is not null from milestones where track_id = '20000000-0000-0000-0000-000000000001' and title = 'Blog post'), true, 'a manual tick is never undone by the check');
select is((select count(*) from milestones where track_id = '20000000-0000-0000-0000-000000000001' and title = 'Devpost submission' and source = 'check'), 1::bigint, 'new step added');
select is((select project_path from tracks where id = '20000000-0000-0000-0000-000000000001'), '/Users/bekha/Projects/kiroween-2026', 'project folder linked');
select isnt((select checked_at from tracks where id = '20000000-0000-0000-0000-000000000001'), null, 'check time recorded');

select apply_progress('20000000-0000-0000-0000-000000000001', null, '[{"title":"Devpost submission","done":false,"due_at":"2026-12-04T18:00:00Z"}]'::jsonb);
select is((select due_at from milestones where track_id = '20000000-0000-0000-0000-000000000001' and title = 'Devpost submission'), '2026-12-04T18:00:00Z'::timestamptz, 'a reported due date moves the step deadline');
select apply_progress('20000000-0000-0000-0000-000000000001', null, '[{"title":"Devpost submission","done":false}]'::jsonb);
select is((select due_at from milestones where track_id = '20000000-0000-0000-0000-000000000001' and title = 'Devpost submission'), '2026-12-04T18:00:00Z'::timestamptz, 'a report without a due date keeps it');

select * from finish();
rollback;
