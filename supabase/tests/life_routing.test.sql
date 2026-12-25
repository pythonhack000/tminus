begin;
select plan(46);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@test.local');
insert into ideas (id, user_id, title, next_step, next_due) values
  ('96000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', 'Лилит', 'Call barbers', '2026-12-25'),
  ('96000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000e1', 'Барберы', null, null),
  ('96000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-0000000000e2', 'Чужая', null, null);
insert into opportunities (id, kind, title, url, apply_deadline) values
  ('95000000-0000-0000-0000-000000000001', 'hackathon', 'Routing hack', 'https://route.test/1', '2026-12-24 12:00+00'),
  ('95000000-0000-0000-0000-000000000002', 'hackathon', 'Lost hack', 'https://route.test/2', null),
  ('95000000-0000-0000-0000-000000000003', 'hackathon', 'Prize hack', 'https://route.test/3', null);
insert into tracks (id, user_id, opportunity_id, status) values
  ('94000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1', '95000000-0000-0000-0000-000000000001', 'want'),
  ('94000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000e1', '95000000-0000-0000-0000-000000000002', 'submitted'),
  ('94000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000e1', '95000000-0000-0000-0000-000000000003', 'submitted');
insert into inbox_notes (id, user_id, kind, body, tg_message_id) values
  ('93000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1', 'text', 'Лилит пуш', 9001),
  ('93000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000e1', 'voice', 'ну да', 9002);

-- The bot files notes (service role) and the idea learns their words.
update inbox_notes set idea_id = '96000000-0000-0000-0000-00000000000a', routed_by = 'word', routed_word = 'Лилит', words = '{лилит,пуш}'
 where id = '93000000-0000-0000-0000-000000000001';
update inbox_notes set idea_id = '96000000-0000-0000-0000-00000000000a', routed_by = 'thread', words = '{утр}'
 where id = '93000000-0000-0000-0000-000000000002';
select is((select words from ideas where id = '96000000-0000-0000-0000-00000000000a'), '{лилит,пуш,утр}'::text[], 'an idea learns the words of its notes');
select throws_ok($$update inbox_notes set routed_word = 'x' where id = '93000000-0000-0000-0000-000000000002'$$,
  '23514', null, 'only a word route names a word');
insert into inbox_notes (id, user_id, kind, body, tg_message_id, idea_id) values
  ('93000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000e1', 'text', 'вручную', 9003, '96000000-0000-0000-0000-00000000000b');
select is((select routed_by from inbox_notes where id = '93000000-0000-0000-0000-000000000003'), 'manual', 'a note filed with no reason is manual');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';

-- A move in the app is his: the reason becomes manual and the words follow the note.
update inbox_notes set idea_id = '96000000-0000-0000-0000-00000000000b' where id = '93000000-0000-0000-0000-000000000002';
select results_eq($$select routed_by, routed_word from inbox_notes where id = '93000000-0000-0000-0000-000000000002'$$,
  $$values ('manual'::text, null::text)$$, 'a move in the app is manual');
select is((select words from ideas where id = '96000000-0000-0000-0000-00000000000a'), '{лилит,пуш}'::text[], 'the old idea forgets the moved note');
select is((select words from ideas where id = '96000000-0000-0000-0000-00000000000b'), '{утр}'::text[], 'the new idea learns it');
update inbox_notes set idea_id = null where id = '93000000-0000-0000-0000-000000000001';
select results_eq($$select routed_by, routed_word from inbox_notes where id = '93000000-0000-0000-0000-000000000001'$$,
  $$values (null::text, null::text)$$, 'back to the inbox clears the reason');
select is((select words from ideas where id = '96000000-0000-0000-0000-00000000000a'), '{}'::text[], 'an idea with no notes has no words');
select throws_ok($$update inbox_notes set idea_id = '96000000-0000-0000-0000-00000000000c' where id = '93000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'a note cannot go into another user''s idea');
select throws_ok($$update inbox_notes set words = '{хак}' where id = '93000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'only the bot writes the words of a note');
delete from ideas where id = '96000000-0000-0000-0000-00000000000b';
select results_eq($$select idea_id, routed_by from inbox_notes where id = '93000000-0000-0000-0000-000000000002'$$,
  $$values (null::uuid, null::text)$$, 'deleting an idea sends its notes back to the inbox');

-- Investments by kind.
select throws_ok($$insert into investments (title, kind, amount, currency, price) values ('Card', 'stuck', 10, 'USD', 5)$$,
  '23514', null, 'stuck money has no price');
select throws_ok($$insert into investments (title, kind, amount, currency, rate) values ('Cafe', 'business', 10, 'USD', 5)$$,
  '23514', null, 'only a deposit has a rate');
select throws_ok($$insert into investments (title, kind, amount, currency) values ('Rubles', 'business', 10, 'RUB')$$,
  '23514', null, 'investments are in somoni or dollars');
insert into investments (title, kind, amount, currency, qty, price) values ('Bitcoin', 'crypto', 900, 'USD', 0.01, 97000);
select results_eq($$select jsonb_array_length(marks), (marks -> 0 ->> 'price')::numeric from investments where id = (select id from investments where title = 'Bitcoin')$$,
  $$values (1, 97000::numeric)$$, 'a price leaves a mark');
update investments set price = 98000 where id = (select id from investments where title = 'Bitcoin');
select results_eq($$select jsonb_array_length(marks), (marks -> 0 ->> 'price')::numeric from investments where id = (select id from investments where title = 'Bitcoin')$$,
  $$values (1, 98000::numeric)$$, 'a second price on the same day replaces the first');
select throws_ok($$update investments set marks = '[]' where id = (select id from investments where title = 'Bitcoin')$$,
  '42501', null, 'only the trigger writes marks');
reset role;
update investments set marks = '[{"at": "2026-12-01", "price": 90000}]' where id = (select id from investments where title = 'Bitcoin');
set local role authenticated;
update investments set price = 99000 where id = (select id from investments where title = 'Bitcoin');
select is((select jsonb_array_length(marks) from investments where id = (select id from investments where title = 'Bitcoin')), 2, 'a new day adds a mark');

select throws_ok($$select invest_cash_out((select id from investments where title = 'Bitcoin'))$$, 'P0001', null, 'only stuck money is cashed out');
insert into investments (title, kind, amount, currency) values ('Payoneer', 'stuck', 750, 'USD');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select throws_ok($$select invest_cash_out((select id from investments where title = 'Payoneer'))$$, 'P0001', null, 'another user cannot cash out his money');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';

select isnt(invest_cash_out((select id from investments where title = 'Payoneer'), 740, '2026-12-20'), null, 'cashing out returns the income');
select results_eq($$select kind, title, amount, received_on from incomes where title = 'Payoneer'$$,
  $$values ('other'::text, 'Payoneer'::text, 740.00::numeric(14, 2), '2026-12-20'::date)$$, 'what arrived is an income');
select is((select count(*) from investments where title = 'Payoneer'), 0::bigint, 'and no longer an investment');
select is((select count(*) from life_events where kind = 'invested' and title = 'Payoneer'), 0::bigint, 'its investment event is gone');

-- A prize that comes in parts.
select throws_ok($$select life_track_move('94000000-0000-0000-0000-000000000003', 'submitted', null, null, '2027-01-10')$$,
  'P0001', null, 'a payout date goes only with a win');
select is(life_track_move('94000000-0000-0000-0000-000000000003', 'won', 500, null, '2027-01-10'), 'accepted', 'a win with a prize');
select is((select due_on from incomes where track_id = '94000000-0000-0000-0000-000000000003'), '2027-01-10'::date,
  'the promised day lands with the win');
select is(life_income_paid((select id from incomes where track_id = '94000000-0000-0000-0000-000000000003'), 200, '2026-12-21'),
  300.00::numeric, 'a part came in, the rest is owed');
select results_eq($$select paid, arrived from incomes where track_id = '94000000-0000-0000-0000-000000000003'$$,
  $$values (200.00::numeric(14, 2), false)$$, 'the part is kept, the prize still waits');
select throws_ok($$select life_track_move('94000000-0000-0000-0000-000000000003', 'lost')$$, 'P0001', null,
  'a prize that started to come in cannot be un-won');
select throws_ok($$select life_income_paid((select id from incomes where track_id = '94000000-0000-0000-0000-000000000003'), 400)$$,
  'P0001', null, 'a payment cannot be more than what is owed');
select is(life_income_paid((select id from incomes where track_id = '94000000-0000-0000-0000-000000000003'), 300, '2027-01-05'),
  0::numeric, 'the last part');
select results_eq($$select arrived, received_on from incomes where track_id = '94000000-0000-0000-0000-000000000003'$$,
  $$values (true, '2027-01-05'::date)$$, 'the last part makes it arrived on its day');
select throws_ok($$select life_income_paid((select id from incomes where track_id = '94000000-0000-0000-0000-000000000003'), 1)$$,
  'P0001', null, 'nothing more comes in after it arrived');

-- Why he lost.
select throws_ok($$select life_track_move('94000000-0000-0000-0000-000000000002', 'won', null, 'luck')$$, 'P0001', null,
  'a reason goes only with a loss');
select is(life_track_move('94000000-0000-0000-0000-000000000002', 'lost', null, '  demo crashed  '), 'rejected', 'a loss with its reason');
select is((select loss_reason from tracks where id = '94000000-0000-0000-0000-000000000002'), 'demo crashed', 'the reason is kept');
select is(life_track_move('94000000-0000-0000-0000-000000000002', 'submitted'), 'submitted', 'reopened');
select is((select loss_reason from tracks where id = '94000000-0000-0000-0000-000000000002'), null, 'a reopened track has no reason');

-- Snoozed cards and post drafts are his own.
insert into card_snoozes (opportunity_id, until) values ('95000000-0000-0000-0000-000000000002', '2027-01-05');
select throws_ok($$insert into post_drafts (body, idea_id) values ('чужое', '96000000-0000-0000-0000-00000000000c')$$,
  '42501', null, 'a post cannot hang on another user''s idea');
select lives_ok($$insert into post_drafts (body, kind, idea_id, track_id) values ('Разбор: демо упало', 'review', '96000000-0000-0000-0000-00000000000a', '94000000-0000-0000-0000-000000000002')$$,
  'a post from an idea and a lost track');
select results_eq($$insert into post_drafts (status) values ('idea') returning body, kind, status$$,
  $$values (''::text, 'post'::text, 'idea'::text)$$, 'a blank post idea');
select results_eq($$update post_drafts set on_day = '2027-01-06' where status = 'idea' returning on_day$$,
  $$values ('2027-01-06'::date)$$, 'a post is moved to another day');

-- The week: deadlines of taken work, promised payouts with what is still owed, idea steps.
reset role;
insert into incomes (user_id, kind, title, amount, currency, arrived, paid, due_on)
values ('00000000-0000-0000-0000-0000000000e1', 'prize', 'Late prize', 1000, 'USD', false, 250, '2026-12-26');
set local role authenticated;
select results_eq($$select kind, day, title, amount from week_events where kind in ('deadline', 'payout', 'idea_step') order by at$$,
  $$values ('deadline'::text, '2026-12-24'::date, 'Routing hack'::text, null::numeric),
           ('idea_step', '2026-12-25', 'Call barbers', null),
           ('payout', '2026-12-26', 'Late prize', 750.00)$$, 'the week has every dated thing he owns');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select is((select count(*) from week_events), 0::bigint, 'another user sees none of his week');
select is((select count(*) from card_snoozes) + (select count(*) from post_drafts), 0::bigint, 'nor his snoozes and posts');

select * from finish();
rollback;
