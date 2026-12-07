begin;
select plan(9);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c1', 'c1@test.local');
insert into opportunities (id, kind, title, url, apply_deadline, funding, cost_estimate_usd, status) values
  ('93000000-0000-0000-0000-000000000001', 'fellowship', 'Open fellowship', 'https://catalogue-test.local/open', now() + interval '10 days', 'fully_funded', null, 'open'),
  ('93000000-0000-0000-0000-000000000002', 'hackathon', 'No deadline', 'https://catalogue-test.local/rolling', null, null, null, 'open'),
  ('93000000-0000-0000-0000-000000000003', 'hackathon', 'Past deadline', 'https://catalogue-test.local/past', now() - interval '1 day', null, null, 'open'),
  ('93000000-0000-0000-0000-000000000004', 'internship', 'Closed one', 'https://catalogue-test.local/closed', now() + interval '10 days', 'free', null, 'closed'),
  ('93000000-0000-0000-0000-000000000005', 'summer_school', 'Paid school', 'https://catalogue-test.local/paid', now() + interval '10 days', 'paid', null, 'open'),
  ('93000000-0000-0000-0000-000000000006', 'course', 'Course with a fee', 'https://catalogue-test.local/fee', now() + interval '10 days', 'partial', 115, 'open');
insert into opportunity_overrides (user_id, opportunity_id, fields) values
  ('00000000-0000-0000-0000-0000000000c1', '93000000-0000-0000-0000-000000000001', '{"title":"Private rename"}');
insert into eligibility (user_id, opportunity_id, verdict, reason, source) values
  ('00000000-0000-0000-0000-0000000000c1', '93000000-0000-0000-0000-000000000001', 'no', 'private reason', 'rules');

set local role anon;
select is((select count(*) from public_catalogue() where url = 'https://catalogue-test.local/open'), 1::bigint, 'an open item with a future deadline is public');
select is((select count(*) from public_catalogue() where url = 'https://catalogue-test.local/rolling'), 1::bigint, 'an item without a deadline is public');
select is((select count(*) from public_catalogue() where url = 'https://catalogue-test.local/past'), 0::bigint, 'a past deadline is not listed');
select is((select count(*) from public_catalogue() where url = 'https://catalogue-test.local/closed'), 0::bigint, 'a closed item is not listed');
select is((select count(*) from public_catalogue() where url in ('https://catalogue-test.local/paid', 'https://catalogue-test.local/fee')), 0::bigint, 'anything that costs money is not listed');
select is((select title from public_catalogue() where url = 'https://catalogue-test.local/open'), 'Open fellowship', 'the owner''s private overrides never leak');
select is((select count(*) from unnest((select proargnames from pg_proc where proname = 'public_catalogue')) n where n in ('verdict', 'reason', 'user_id')), 0::bigint, 'no personal columns in the catalogue');
select throws_ok('select * from opportunities', '42501', null, 'anon still cannot read the table itself');
select throws_ok('select * from eligibility', '42501', null, 'anon still cannot read eligibility');
reset role;

select * from finish();
rollback;
