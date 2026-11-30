begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'c1@test.local'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@test.local');
insert into opportunities (id, kind, title, url, apply_deadline) values
  ('30000000-0000-0000-0000-000000000001', 'hackathon', 'Steps hack', 'https://steps-test.local/hack', now() + interval '10 days'),
  ('30000000-0000-0000-0000-000000000002', 'internship', 'Steps intern', 'https://steps-test.local/intern', now() + interval '2 days'),
  ('30000000-0000-0000-0000-000000000003', 'hackathon', 'Steps planned', 'https://steps-test.local/planned', now() + interval '10 days');
insert into tracks (id, user_id, opportunity_id, status) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-000000000001', 'in_progress'),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-000000000002', 'in_progress'),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-000000000003', 'in_progress');
insert into milestones (user_id, track_id, title) values
  ('00000000-0000-0000-0000-0000000000c1', '40000000-0000-0000-0000-000000000003', 'Own plan');

select is(seed_steps('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1'), 5, 'a hackathon gets five template steps');
select is((select count(*) from milestones where track_id = '40000000-0000-0000-0000-000000000001' and due_at is not null and source = 'rules'), 5::bigint, 'every step has a due date counted back from the deadline');
select is((select title from milestones where track_id = '40000000-0000-0000-0000-000000000001' order by sort desc limit 1), 'Submitted', 'the last step is the submission');
select ok((select max(due_at) from milestones where track_id = '40000000-0000-0000-0000-000000000001') < now() + interval '10 days', 'the submission is due before the deadline');
select is(seed_steps('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1'), 0, 'seeding twice adds nothing');
select is(seed_steps('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000c1'), 0, 'a track with its own plan is left alone');
select is(seed_steps('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1'), 4, 'an internship gets the application template');
select is((select count(*) from milestones where track_id = '40000000-0000-0000-0000-000000000002' and due_at is null), 2::bigint, 'steps whose date already passed get no due date');

-- keep_done: the nightly check may tick steps but never untick them.
update milestones set done_at = now() where track_id = '40000000-0000-0000-0000-000000000001' and title = 'Working MVP';
select apply_progress('40000000-0000-0000-0000-000000000001', null, '[{"title":"Working MVP","done":false,"evidence":"not found"}]'::jsonb, true);
select isnt((select done_at from milestones where track_id = '40000000-0000-0000-0000-000000000001' and title = 'Working MVP'), null, 'keep_done never unticks a step');

select * from finish();
rollback;
