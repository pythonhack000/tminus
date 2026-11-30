begin;
select plan(14);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local');
insert into opportunities (id, kind, title, url, apply_deadline, mode) values
  ('70000000-0000-0000-0000-000000000001', 'job', 'Remote React dev', 'https://apply-test.local/job', null, 'online'),
  ('70000000-0000-0000-0000-000000000002', 'internship', 'Summer intern', 'https://apply-test.local/intern', now() + interval '30 days', 'online'),
  ('70000000-0000-0000-0000-000000000003', 'hackathon', 'Some hack', 'https://apply-test.local/hack', now() + interval '30 days', 'online');
insert into tracks (id, user_id, opportunity_id, status) values
  ('80000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-000000000001', 'want'),
  ('80000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-000000000002', 'want'),
  ('80000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-000000000003', 'submitted');

-- A job without a deadline still gets dated steps: apply within 5 days.
select is(seed_steps('70000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1'), 4, 'a job gets the 4 template steps');
select isnt((select due_at from milestones where track_id = '80000000-0000-0000-0000-000000000001' and title = 'Application sent'), null, 'no deadline: the last step is still dated');
select ok((select due_at < now() + interval '5 days' from milestones where track_id = '80000000-0000-0000-0000-000000000001' and title = 'Application sent'), 'and it is within 5 days');

select record_application('80000000-0000-0000-0000-000000000001', 'hh.ru', 'cv-frontend', 'sent via hh.ru form');
select is((select status::text from tracks where id = '80000000-0000-0000-0000-000000000001'), 'submitted', 'sent application is submitted');
select isnt((select done_at from milestones where track_id = '80000000-0000-0000-0000-000000000001' and title = 'Application sent'), null, 'the send step is ticked');
select ok((select due_at > now() + interval '6 days' from milestones where track_id = '80000000-0000-0000-0000-000000000001' and title = 'Follow-up'), 'a follow-up is due in a week');
select record_application('80000000-0000-0000-0000-000000000001', 'hh.ru', 'cv-frontend', null);
select is((select count(*) from milestones where track_id = '80000000-0000-0000-0000-000000000001' and title = 'Follow-up'), 1::bigint, 'recording twice adds no second follow-up');

select throws_ok($$select record_response('80000000-0000-0000-0000-000000000002', 'interview', null)$$, 'P0001', 'record the application first', 'no answer before sending');

select record_application('80000000-0000-0000-0000-000000000002', 'company site', 'cv-general', null);
select record_response('80000000-0000-0000-0000-000000000001', 'interview', 'call on Monday');
select isnt((select done_at from milestones where track_id = '80000000-0000-0000-0000-000000000001' and title = 'Follow-up'), null, 'an answer closes the follow-up');
select is((select count(*) from milestones where track_id = '80000000-0000-0000-0000-000000000001' and title = 'Interview prep'), 1::bigint, 'an interview adds a prep step');
select record_response('80000000-0000-0000-0000-000000000002', 'rejected', null);
select is((select status::text from tracks where id = '80000000-0000-0000-0000-000000000002'), 'rejected', 'a rejection closes the track');

select is((select row(sent, answered, interviews, offers, rejected)::text from apply_funnel('00000000-0000-0000-0000-0000000000e1') where dim = 'all'),
          '(2,2,1,0,1)', 'the funnel counts applications, not hackathons');
select is((select sent from apply_funnel('00000000-0000-0000-0000-0000000000e1') where dim = 'via' and key = 'hh.ru'), 1, 'the funnel splits by site');
select is((select submitted from track_stats('00000000-0000-0000-0000-0000000000e1')), 1, 'the hackathon score ignores applications');

select * from finish();
rollback;
