begin;
select plan(38);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@test.local');
insert into opportunities (id, kind, title, url) values
  ('95000000-0000-0000-0000-000000000001', 'hackathon', 'Prize hack', 'https://life.test/1'),
  ('95000000-0000-0000-0000-000000000002', 'job', 'Backend job', 'https://life.test/2'),
  ('95000000-0000-0000-0000-000000000003', 'hackathon', 'Skipped hack', 'https://life.test/3');
insert into inbox_notes (user_id, kind, body, project, tg_message_id) values
  ('00000000-0000-0000-0000-0000000000e1', 'voice', 'Queue bot for barbers', 'Swarm', 1),
  ('00000000-0000-0000-0000-0000000000e2', 'text', 'Not yours', 'общее', 1);

set local role anon;
select throws_ok('select * from inbox_notes', '42501', null, 'anon cannot read notes');
select throws_ok('select * from incomes', '42501', null, 'anon cannot read incomes');
select throws_ok('select * from life_events', '42501', null, 'anon cannot read events');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select is((select count(*) from inbox_notes), 1::bigint, 'only own notes are visible');
select throws_ok($$insert into inbox_notes (user_id, kind, body, tg_message_id) values ('00000000-0000-0000-0000-0000000000e1', 'text', 'x', 2)$$,
  '42501', null, 'notes come only from the bot');
select throws_ok($$insert into life_events (user_id, kind, title, ref) values ('00000000-0000-0000-0000-0000000000e1', 'won', 'Fake win', gen_random_uuid())$$,
  '42501', null, 'events cannot be written by hand');

select lives_ok($$insert into incomes (kind, title, amount, currency) values ('swarm', 'Swarm landing for a cafe', 1500, 'TJS')$$,
  'can add an income');
select is((select user_id from incomes where title = 'Swarm landing for a cafe'), '00000000-0000-0000-0000-0000000000e1'::uuid,
  'a new income belongs to whoever added it');
select is((select amount from life_events where kind = 'money'), 1500.00::numeric(14, 2), 'an income becomes a money event');
select throws_ok($$insert into incomes (kind, title, amount, currency) values ('job', 'Free work', 0, 'USD')$$,
  '23514', null, 'amount must be positive');
select throws_ok($$insert into incomes (kind, title, amount, currency) values ('job', 'Odd money', 10, 'XYZ')$$,
  '23514', null, 'only known currencies');
select throws_ok($$insert into incomes (kind, title, amount, currency, track_id) values ('prize', 'Fake prize', 10, 'USD', gen_random_uuid())$$,
  '42501', null, 'a prize cannot be pinned to a track by hand');
delete from incomes where title = 'Swarm landing for a cafe';
select is((select count(*) from life_events where kind = 'money'), 0::bigint, 'deleting the income removes its event');

insert into tracks (user_id, opportunity_id, status) values
  ('00000000-0000-0000-0000-0000000000e1', '95000000-0000-0000-0000-000000000001', 'want'),
  ('00000000-0000-0000-0000-0000000000e1', '95000000-0000-0000-0000-000000000003', 'skip');
select is((select title from life_events where kind = 'took'), 'Prize hack', 'swiping right records that he took it');
select is((select count(*) from life_events), 1::bigint, 'swiping left records nothing');

update tracks set status = 'drafting' where opportunity_id = '95000000-0000-0000-0000-000000000001';
select is((select count(*) from life_events where kind = 'took'), 1::bigint, 'moving on from want does not repeat took');
update tracks set status = 'submitted' where opportunity_id = '95000000-0000-0000-0000-000000000001';
select is((select count(*) from life_events where kind = 'submitted'), 1::bigint, 'submitting is an event');

reset role;
update tracks set status = 'accepted', prize_won_usd = 500, closed_at = '2026-12-20 10:00+05'
 where opportunity_id = '95000000-0000-0000-0000-000000000001';
set local role authenticated;
select is((select amount from life_events where kind = 'won'), 500.00::numeric(14, 2), 'the win carries its prize');
select results_eq($$select kind, amount, currency, received_on from incomes$$,
  $$values ('prize'::text, 500.00::numeric(14, 2), 'USD'::text, '2026-12-20'::date)$$, 'the prize lands in incomes by itself');
select is((select count(*) from life_events where kind = 'money'), 0::bigint, 'a prize is not counted twice as money');
insert into incomes (kind, title, amount, currency) values ('prize', 'Local jam', 50, 'USD');
select is((select count(*) from life_events where kind = 'money' and title = 'Local jam'), 1::bigint, 'a prize typed in by hand shows in the week');
delete from incomes where title = 'Local jam';

reset role;
update tracks set prize_won_usd = 750 where opportunity_id = '95000000-0000-0000-0000-000000000001';
set local role authenticated;
select is((select amount from incomes where kind = 'prize'), 750.00::numeric(14, 2), 'a corrected prize updates the income, no second row');

insert into tracks (user_id, opportunity_id, status) values
  ('00000000-0000-0000-0000-0000000000e1', '95000000-0000-0000-0000-000000000002', 'submitted');
reset role;
update tracks set status = 'accepted', response = 'offer' where opportunity_id = '95000000-0000-0000-0000-000000000002';
set local role authenticated;
select results_eq($$select kind from life_events where title = 'Backend job' order by kind$$,
  $$values ('offer'::text), ('submitted'::text)$$, 'a job offer is one offer event, not also a win');

select results_eq($$select submitted, replied, won from life_score$$, $$values (2, 1, 2)$$, 'the score counts real events');

delete from tracks where opportunity_id = '95000000-0000-0000-0000-000000000003';
insert into tracks (user_id, opportunity_id, status) values
  ('00000000-0000-0000-0000-0000000000e1', '95000000-0000-0000-0000-000000000003', 'want');
delete from tracks where opportunity_id = '95000000-0000-0000-0000-000000000003';
select is((select count(*) from life_events where title = 'Skipped hack'), 0::bigint, 'undoing a swipe removes its event');

insert into tracks (user_id, opportunity_id, status) values
  ('00000000-0000-0000-0000-0000000000e1', '95000000-0000-0000-0000-000000000003', 'new');
update tracks set status = 'want' where opportunity_id = '95000000-0000-0000-0000-000000000003';
update tracks set status = 'new' where opportunity_id = '95000000-0000-0000-0000-000000000003';
select is((select count(*) from life_events where title = 'Skipped hack'), 0::bigint, 'undoing a swipe on a kept track removes its event');

insert into ideas (user_id, title) values ('00000000-0000-0000-0000-0000000000e1', 'Barber queue');
select is((select count(*) from life_events where kind = 'idea' and title = 'Barber queue'), 1::bigint, 'a new idea is an event');

reset role;
set local role service_role;
insert into miniapp_logins (hash) values ('launch-1');
select throws_ok($$insert into miniapp_logins (hash) values ('launch-1')$$, '23505', null, 'a launch signs in only once');
reset role;
set local role authenticated;
select throws_ok($$select * from miniapp_logins$$, '42501', null, 'the app cannot read used launches');

-- Notes join the atlas: his own ideas only.
reset role;
insert into ideas (id, user_id, title) values
  ('96000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1', 'Own atlas idea'),
  ('96000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000e2', 'Someone else''s idea');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select lives_ok($$update inbox_notes set idea_id = '96000000-0000-0000-0000-000000000001' where body = 'Queue bot for barbers'$$,
  'a note attaches to his own idea');
select throws_ok($$update inbox_notes set idea_id = '96000000-0000-0000-0000-000000000002' where body = 'Queue bot for barbers'$$,
  '42501', null, 'a note cannot attach to another user''s idea');
select throws_ok($$update inbox_notes set body = 'rewritten' where body = 'Queue bot for barbers'$$,
  '42501', null, 'the app cannot rewrite what the bot heard');

-- The day's portion is fixed by the first caller with something to propose.
select is((select count(*) from claim_today(current_date, '[]'::jsonb)), 0::bigint, 'an empty proposal leaves the day open');
select is((select count(*) from claim_today(current_date, '[{"opportunity_id":"95000000-0000-0000-0000-000000000001","pile":"hack","rank":1}]'::jsonb)),
  1::bigint, 'the first open of the day stores its portion');
select is((select array_agg(opportunity_id::text) from claim_today(current_date, '[{"opportunity_id":"95000000-0000-0000-0000-000000000002","pile":"job","rank":1}]'::jsonb)),
  array['95000000-0000-0000-0000-000000000001'], 'a later call reads the stored portion instead of a new one');
select throws_ok($$select * from claim_today(current_date + 5, '[]'::jsonb)$$, 'P0001', null, 'only today can be claimed');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select is((select count(*) from daily_picks), 0::bigint, 'another user sees none of his portion');
select throws_ok($$insert into life_settings (user_id, usd_rate) values ('00000000-0000-0000-0000-0000000000e1', 10.9)$$,
  '42501', null, 'settings are written only for oneself');

select * from finish();
rollback;
