begin;
select plan(5);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f2', 'f2@test.local');
insert into profile (user_id, skip_roles) values ('00000000-0000-0000-0000-0000000000f2', 'front[ -]?end|фронт[ -]?енд');
insert into opportunities (id, kind, title, url, themes) values
  ('91000000-0000-0000-0000-000000000001', 'job', 'Junior Frontend Developer', 'https://skip-test.local/1', array['React']),
  ('91000000-0000-0000-0000-000000000002', 'internship', 'Big tech internship', 'https://skip-test.local/2', array['Frontend', 'Paid']),
  ('91000000-0000-0000-0000-000000000003', 'job', 'Junior Penetration Tester', 'https://skip-test.local/3', array['Security']),
  ('91000000-0000-0000-0000-000000000004', 'hackathon', 'Frontend Jam', 'https://skip-test.local/4', array['Frontend']),
  ('91000000-0000-0000-0000-000000000005', 'job', 'Full-stack разработчик', 'https://skip-test.local/5', null);

select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f2', 2000) where id = '91000000-0000-0000-0000-000000000001'), 0::bigint, 'a skipped role in the title is hidden');
select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f2', 2000) where id = '91000000-0000-0000-0000-000000000002'), 0::bigint, 'a skipped role in the themes is hidden');
select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f2', 2000) where id = '91000000-0000-0000-0000-000000000003'), 1::bigint, 'other roles stay');
select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f2', 2000) where id = '91000000-0000-0000-0000-000000000004'), 1::bigint, 'hackathons are never hidden by role');
select is((select count(*) from bot_radar('00000000-0000-0000-0000-0000000000f2', 2000) where id = '91000000-0000-0000-0000-000000000005'), 1::bigint, 'only the given pattern is skipped');

select * from finish();
rollback;
