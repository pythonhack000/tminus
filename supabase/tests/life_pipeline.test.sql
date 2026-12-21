begin;
select plan(38);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'f2@test.local');
insert into opportunities (id, kind, title, url, prize_usd) values
  ('97000000-0000-0000-0000-000000000001', 'hackathon', 'Pipeline hack', 'https://pipe.test/1', 3000),
  ('97000000-0000-0000-0000-000000000002', 'hackathon', 'Other hack', 'https://pipe.test/2', null);
insert into tracks (id, user_id, opportunity_id, status) values
  ('98000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000f1', '97000000-0000-0000-0000-000000000001', 'want'),
  ('98000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000f2', '97000000-0000-0000-0000-000000000002', 'submitted');
insert into milestones (user_id, track_id, title, sort) values
  ('00000000-0000-0000-0000-0000000000f1', '98000000-0000-0000-0000-000000000001', 'Application sent', 0),
  ('00000000-0000-0000-0000-0000000000f1', '98000000-0000-0000-0000-000000000001', 'Results announced', 1);

set local role anon;
select throws_ok('select * from investments', '42501', null, 'anon cannot read investments');
select throws_ok($$select life_track_move('98000000-0000-0000-0000-000000000001', 'steps')$$, '42501', null, 'anon cannot move tracks');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';

-- The submission moves stage by stage from the phone.
select is(life_track_move('98000000-0000-0000-0000-000000000001', 'steps'), 'in_progress', 'steps is in_progress');
select is(life_track_move('98000000-0000-0000-0000-000000000001', 'draft'), 'drafting', 'draft is drafting');
select throws_ok($$select life_track_move('98000000-0000-0000-0000-000000000001', 'won', 500)$$,
  'P0001', null, 'nothing wins before it is submitted');
select is(life_track_move('98000000-0000-0000-0000-000000000001', 'submitted'), 'submitted', 'submitting from the phone');
select isnt((select applied_at from tracks where id = '98000000-0000-0000-0000-000000000001'), null, 'submitting stamps the date');
select isnt((select closed_at from tracks where id = '98000000-0000-0000-0000-000000000001'), null, 'submitting closes the work, like the bot does');
select isnt((select done_at from milestones where title = 'Application sent'), null, 'submitting ticks its step');
select is((select count(*) from life_events where kind = 'submitted'), 1::bigint, 'submitting is one event');

select is(life_track_move('98000000-0000-0000-0000-000000000001', 'won', 750), 'accepted', 'a win with its prize');
select is((select amount from incomes where kind = 'prize'), 750.00::numeric(14, 2), 'the prize lands in incomes');
select is((select arrived from incomes where kind = 'prize'), false, 'a won prize waits until it arrives');
select isnt((select done_at from milestones where title = 'Results announced'), null, 'the result ticks its step');
select throws_ok($$insert into incomes (kind, title, amount, currency, arrived) values ('job', 'Fake pending', 10, 'USD', false)$$,
  '42501', null, 'only a win makes money that has not arrived');

-- A mis-tap is corrected in place: the wrong outcome leaves no trace.
select is(life_track_move('98000000-0000-0000-0000-000000000001', 'lost'), 'rejected', 'a loss replaces the win');
select is((select count(*) from incomes where kind = 'prize'), 0::bigint, 'the prize goes with the win');
select results_eq($$select kind from life_events where kind in ('won', 'lost')$$, $$values ('lost'::text)$$,
  'the feed keeps only the outcome that stands');
select is((select prize_won_usd from tracks where id = '98000000-0000-0000-0000-000000000001'), null, 'a loss carries no prize');

-- Once the money came in, the outcome is locked: it is his income now.
select is(life_track_move('98000000-0000-0000-0000-000000000001', 'won', 750), 'accepted', 'won after all');
update incomes set arrived = true, received_on = '2027-01-15' where kind = 'prize';
select is((select received_on from incomes where kind = 'prize' and arrived), '2027-01-15'::date, 'he marks the day the money came');
select throws_ok($$select life_track_move('98000000-0000-0000-0000-000000000001', 'lost')$$, 'P0001', null, 'a prize that came in cannot be un-won from the phone');
reset role;
update tracks set status = 'rejected' where id = '98000000-0000-0000-0000-000000000001';
select is((select count(*) from incomes where track_id = '98000000-0000-0000-0000-000000000001' and arrived), 1::bigint, 'no track move deletes money that came in');
set local role authenticated;

select is(life_track_move('98000000-0000-0000-0000-000000000001', 'draft'), 'drafting', 'back to the draft');
select is((select count(*) from life_events where kind in ('submitted', 'lost', 'won')), 0::bigint, 'an unsent draft has no submission or result');
select is((select count(*) from milestones where done_at is not null), 0::bigint, 'and its sent and results steps are unticked');

select throws_ok($$select life_track_move('98000000-0000-0000-0000-000000000001', 'launched')$$,
  'P0001', null, 'only known stages');
select throws_ok($$select life_track_move('98000000-0000-0000-0000-000000000002', 'lost')$$,
  'P0001', null, 'another user''s track is not found');

update tracks set draft = 'We built a queue bot for barbers.' where id = '98000000-0000-0000-0000-000000000001';
select is((select draft from tracks where id = '98000000-0000-0000-0000-000000000001'), 'We built a queue bot for barbers.', 'the draft is kept on the track');

insert into tracks (id, user_id, opportunity_id, status) values
  ('98000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000f1', '97000000-0000-0000-0000-000000000002', 'submitted');
select throws_ok($$select life_track_move('98000000-0000-0000-0000-000000000003', 'won', 2e9)$$, 'P0001', null, 'a prize has a ceiling');
select is(life_track_move('98000000-0000-0000-0000-000000000003', 'won', 0.004), 'accepted', 'a prize that rounds to nothing still wins');
select is((select count(*) from incomes where track_id = '98000000-0000-0000-0000-000000000003'), 0::bigint, 'and brings no money');

-- Investments: his own, in their own currency, with a value he types when he checks it.
select lives_ok($$insert into investments (title, amount, currency, invested_on) values ('Index fund', 200, 'USD', '2026-12-01')$$,
  'can add an investment');
select results_eq($$select kind, amount, currency, at::date from life_events where kind = 'invested'$$,
  $$values ('invested'::text, 200.00::numeric(14, 2), 'USD'::text, '2026-12-01'::date)$$, 'an investment is an event');
select throws_ok($$insert into investments (title, amount, currency, value_now) values ('Half typed', 10, 'USD', 12)$$,
  '23514', null, 'a value comes with the day it was checked');
select throws_ok($$insert into investments (title, amount, currency) values ('Nothing', 0, 'TJS')$$,
  '23514', null, 'amount must be positive');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select is((select count(*) from investments), 0::bigint, 'another user sees none of his investments');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
delete from investments where title = 'Index fund';
select is((select count(*) from life_events where kind = 'invested'), 0::bigint, 'deleting the investment removes its event');

select * from finish();
rollback;
