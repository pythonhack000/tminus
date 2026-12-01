begin;
select plan(4);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f3', 'f3@test.local');
insert into profile (user_id, skip_paid) values ('00000000-0000-0000-0000-0000000000f3', true);
insert into opportunities (id, kind, title, url, funding, cost_estimate_usd) values
  ('92000000-0000-0000-0000-000000000001', 'summer_school', 'Paid school', 'https://paid-test.local/1', 'paid', null),
  ('92000000-0000-0000-0000-000000000002', 'course', 'Course with a fee', 'https://paid-test.local/2', 'partial', 115),
  ('92000000-0000-0000-0000-000000000003', 'fellowship', 'Funded fellowship', 'https://paid-test.local/3', 'fully_funded', null),
  ('92000000-0000-0000-0000-000000000004', 'hackathon', 'Hackathon with a ticket', 'https://paid-test.local/4', 'paid', 20);

select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f3', 2000) where id = '92000000-0000-0000-0000-000000000001'), 0::bigint, 'a paid program is hidden');
select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f3', 2000) where id = '92000000-0000-0000-0000-000000000002'), 0::bigint, 'anything with a cost is hidden');
select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f3', 2000) where id = '92000000-0000-0000-0000-000000000003'), 1::bigint, 'funded programs stay');
select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f3', 2000) where id = '92000000-0000-0000-0000-000000000004'), 1::bigint, 'hackathons are not hidden by cost');

select * from finish();
rollback;
