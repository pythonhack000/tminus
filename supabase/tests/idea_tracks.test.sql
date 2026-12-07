begin;
select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'f2@test.local');
insert into ideas (id, user_id, title, pitch, next_step, owners_asked, owners_yes) values
  ('96000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000f1', 'Slotly', 'salon booking', 'Call the salon on Rudaki', 4, 1),
  ('96000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000f2', 'Theirs', '', null, 5, 5);

-- Demand constraint
select throws_ok($$update ideas set owners_yes = 5 where id = '96000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'more yes than asked is refused');
select throws_ok($$update ideas set owners_asked = -1, owners_yes = 0 where id = '96000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'negative counts are refused');

-- The gate, as the owner through the app
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select throws_ok($$update ideas set status = 'building' where id = '96000000-0000-0000-0000-000000000001'$$,
  'P0001', 'Talk to at least 3 owners first: 1 of 3 said yes', 'Building is refused below three yes');
select throws_ok($$insert into ideas (user_id, title, status) values ('00000000-0000-0000-0000-0000000000f1', 'Shortcut', 'building')$$,
  'P0001', 'Talk to at least 3 owners first: 0 of 3 said yes', 'an idea cannot be born in Building');
select throws_ok($$select start_idea_track('96000000-0000-0000-0000-000000000001')$$,
  'P0001', 'Talk to at least 3 owners first: 1 of 3 said yes', 'Start building is refused below three yes');

update ideas set owners_asked = 5, owners_yes = 3 where id = '96000000-0000-0000-0000-000000000001';
select throws_ok($$select start_idea_track('96000000-0000-0000-0000-000000000001', now() + interval '1 day')$$,
  'P0001', 'launch date must be at least 3 days ahead', 'a launch date in a day is refused');
select throws_ok($$select start_idea_track('96000000-0000-0000-0000-000000000002')$$,
  'P0001', 'idea not found', 'another owner''s idea cannot be started');

-- Start building
select lives_ok($$select start_idea_track('96000000-0000-0000-0000-000000000001', now() + interval '20 days')$$, 'three yes start a track');
select is((select status::text from ideas where id = '96000000-0000-0000-0000-000000000001'), 'building', 'the idea moves to Building');
select is((select t.status::text from tracks t join ideas i on i.opportunity_id = t.opportunity_id where i.id = '96000000-0000-0000-0000-000000000001'),
  'in_progress', 'a live track is linked to the idea');
select is((select count(*) from milestones m join tracks t on t.id = m.track_id join ideas i on i.opportunity_id = t.opportunity_id
            where i.id = '96000000-0000-0000-0000-000000000001'), 6::bigint, 'the track gets the demand step and five dated steps');
select is((select count(*) from milestones m join tracks t on t.id = m.track_id join ideas i on i.opportunity_id = t.opportunity_id
            where i.id = '96000000-0000-0000-0000-000000000001' and m.done_at is null and m.due_at is null), 0::bigint, 'every open step has a due date');
select is((select max(m.due_at) <= now() + interval '20 days' from milestones m join tracks t on t.id = m.track_id
            join ideas i on i.opportunity_id = t.opportunity_id where i.id = '96000000-0000-0000-0000-000000000001'), true, 'no step is due after launch');
select is(start_idea_track('96000000-0000-0000-0000-000000000001'),
  (select opportunity_id from ideas where id = '96000000-0000-0000-0000-000000000001'), 'starting twice returns the same track');
reset role;

set local role anon;
select is((select count(*) from public_catalogue() where kind::text = 'product'), 0::bigint, 'product tracks stay off the public catalogue');
reset role;

-- No emoji
select throws_ok($$insert into ideas (user_id, title) values ('00000000-0000-0000-0000-0000000000f1', E'Car wash \U0001F697')$$,
  '23514', null, 'an emoji in an idea is refused');
select is((select count(*) from ideas where has_emoji(title) or has_emoji(pitch) or has_emoji(fit) or has_emoji(adaptation))
          + (select count(*) from idea_sources where has_emoji(name) or has_emoji(note)), 0::bigint, 'seed data holds no emoji');

select * from finish();
rollback;
