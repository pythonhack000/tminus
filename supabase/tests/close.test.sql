begin;
select plan(8);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000d1', 'd1@test.local');
insert into opportunities (id, kind, title, url, apply_deadline) values
  ('50000000-0000-0000-0000-000000000001', 'hackathon', 'Close sent', 'https://close-test.local/sent', now() - interval '2 days'),
  ('50000000-0000-0000-0000-000000000002', 'hackathon', 'Close dropped', 'https://close-test.local/dropped', now() - interval '2 days');
insert into tracks (id, user_id, opportunity_id, status) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1', '50000000-0000-0000-0000-000000000001', 'in_progress'),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000d1', '50000000-0000-0000-0000-000000000002', 'in_progress');
insert into milestones (user_id, track_id, title, done_at, sort) values
  ('00000000-0000-0000-0000-0000000000d1', '60000000-0000-0000-0000-000000000002', 'Working MVP', now(), 0),
  ('00000000-0000-0000-0000-0000000000d1', '60000000-0000-0000-0000-000000000002', 'Demo video', null, 1),
  ('00000000-0000-0000-0000-0000000000d1', '60000000-0000-0000-0000-000000000002', 'Submitted', null, 2);

select close_track('60000000-0000-0000-0000-000000000001', 'submitted', '2027-02-15T12:00:00Z', 'devpost gallery shows the entry');
select is((select status::text from tracks where id = '60000000-0000-0000-0000-000000000001'), 'submitted', 'a sent entry waits for results');
select is((select results_at from tracks where id = '60000000-0000-0000-0000-000000000001'), '2027-02-15T12:00:00Z'::timestamptz, 'results date stored');
select is((select due_at from milestones where track_id = '60000000-0000-0000-0000-000000000001' and title = 'Results announced'), '2027-02-15T12:00:00Z'::timestamptz, 'the results date becomes a step the bot reminds about');
select close_track('60000000-0000-0000-0000-000000000001', 'submitted', '2027-02-15T12:00:00Z', null);
select is((select count(*) from milestones where track_id = '60000000-0000-0000-0000-000000000001' and title = 'Results announced'), 1::bigint, 'closing twice adds no second results step');

select is(close_track('60000000-0000-0000-0000-000000000002', 'dropped', null, 'no video, no submission'), 'Demo video', 'a drop names the first open step');
select is((select status::text from tracks where id = '60000000-0000-0000-0000-000000000002'), 'dropped', 'dropped track leaves the board');
select is((select stalled_step from tracks where id = '60000000-0000-0000-0000-000000000002'), 'Demo video', 'stalled step stored for the stats');
select throws_ok($$select close_track('60000000-0000-0000-0000-000000000002', 'won', null, null)$$, 'P0001', 'outcome must be submitted or dropped', 'unknown outcome refused');

select * from finish();
rollback;
