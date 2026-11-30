begin;
select plan(3);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local');
insert into profile (user_id, avoid_countries) values ('00000000-0000-0000-0000-0000000000f1', array['RU']);
insert into opportunities (id, kind, title, url, location_country, mode) values
  ('90000000-0000-0000-0000-000000000001', 'internship', 'Onsite Moscow', 'https://avoid-test.local/onsite', 'RU', 'onsite'),
  ('90000000-0000-0000-0000-000000000002', 'job', 'Remote from RU', 'https://avoid-test.local/remote', 'RU', 'online'),
  ('90000000-0000-0000-0000-000000000003', 'internship', 'Onsite Zurich', 'https://avoid-test.local/zurich', 'CH', 'onsite');

select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f1', 2000) where id = '90000000-0000-0000-0000-000000000001'), 0::bigint, 'onsite in an avoided country is hidden');
select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f1', 2000) where id = '90000000-0000-0000-0000-000000000002'), 1::bigint, 'remote work from there stays');
select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f1', 2000) where id = '90000000-0000-0000-0000-000000000003'), 1::bigint, 'other countries stay');

select * from finish();
rollback;
