begin;
select plan(11);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local');
insert into opportunities (id, kind, title, url, apply_deadline) values
  ('70000000-0000-0000-0000-000000000001', 'hackathon', 'Rec won', 'https://record-test.local/won', '2026-11-20T00:00:00Z'),
  ('70000000-0000-0000-0000-000000000002', 'hackathon', 'Rec lost', 'https://record-test.local/lost', '2026-10-01T00:00:00Z'),
  ('70000000-0000-0000-0000-000000000003', 'hackathon', 'Rec active', 'https://record-test.local/active', '2026-12-20T00:00:00Z'),
  ('70000000-0000-0000-0000-000000000004', 'hackathon', 'Rec dropped', 'https://record-test.local/dropped', '2026-11-01T00:00:00Z'),
  ('70000000-0000-0000-0000-000000000005', 'hackathon', 'Rec hidden', 'https://record-test.local/hidden', '2026-11-01T00:00:00Z'),
  ('70000000-0000-0000-0000-000000000006', 'job', 'Rec job', 'https://record-test.local/job', '2026-11-01T00:00:00Z');
insert into tracks (user_id, opportunity_id, status, prize_won_usd, award, projects, public) values
  ('00000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-000000000001', 'accepted', 1500, '2nd place', '[{"name":"Ripple","url":"https://devpost.com/software/ripple"}]', true),
  ('00000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-000000000002', 'rejected', null, null, '[]', true),
  ('00000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-000000000003', 'in_progress', null, null, '[]', true),
  ('00000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-000000000004', 'dropped', null, null, '[]', true),
  ('00000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-000000000005', 'submitted', null, null, '[]', false),
  ('00000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-000000000006', 'submitted', null, null, '[]', true);

insert into profile (user_id, links) values ('00000000-0000-0000-0000-0000000000e1', '{"email_note":"private","public":{"name":"Test Person","links":[]}}');
set local role anon;
select is((select count(*) from public_record() where url like 'https://record-test.local/%'), 2::bigint, 'only sent entries are public; active, dropped and hidden ones are not');
select is((select outcome from public_record() where url = 'https://record-test.local/won'), 'won', 'a win shows as won');
select is((select outcome from public_record() where url = 'https://record-test.local/lost'), 'submitted', 'a loss shows only as a submission');
select is((select prize_usd from public_record() where url = 'https://record-test.local/won'), 1500::numeric, 'prize is public for a win');
select is((select projects -> 0 ->> 'url' from public_record() where url = 'https://record-test.local/won'), 'https://devpost.com/software/ripple', 'project links are public');
select is((select year from public_record() where url = 'https://record-test.local/won'), 2026, 'year comes from the deadline');
select is((select count(*) from public_record() where url = 'https://record-test.local/job'), 0::bigint, 'job applications never go public');
select throws_ok('select * from tracks', '42501', null, 'anon still cannot read tracks');
select throws_ok('select * from milestones', '42501', null, 'anon still cannot read steps');
select is(public_owner() ->> 'name', 'Test Person', 'the public name is readable');
select is(public_owner() ? 'email_note', false, 'other profile links stay private');
reset role;

select * from finish();
rollback;
