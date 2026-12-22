begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@test.local');
insert into life_settings (user_id, usd_rate) values ('00000000-0000-0000-0000-0000000000e2', 9.5);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';

-- The app writes only the columns it changes; the first write makes the row.
select lives_ok(
  $$insert into life_settings (theme) values ('dark') on conflict (user_id) do update set theme = excluded.theme$$,
  'the first change makes his row');
select results_eq(
  $$select theme, accent, voice, goal_by from life_settings$$,
  $$values ('dark'::text, 'none'::text, 'loud'::text, null::date)$$,
  'he sees only his own row, with the defaults he did not touch');
select lives_ok(
  $$insert into life_settings (voice, goal_amount, goal_currency, goal_by, rub_rate) values ('mute', 20000, 'TJS', '2027-03-01', 0.12)
    on conflict (user_id) do update set voice = excluded.voice, goal_amount = excluded.goal_amount,
      goal_currency = excluded.goal_currency, goal_by = excluded.goal_by, rub_rate = excluded.rub_rate$$,
  'a second change merges into it');
select results_eq(
  $$select theme, voice, goal_amount, goal_by, rub_rate from life_settings$$,
  $$values ('dark'::text, 'mute'::text, 20000::numeric, '2027-03-01'::date, 0.12::numeric)$$,
  'the earlier change is kept');
select throws_ok($$update life_settings set theme = 'blue'$$, '23514', null, 'an unknown theme is refused');
select throws_ok($$update life_settings set voice = 'whisper'$$, '23514', null, 'an unknown voice is refused');
select throws_ok($$update life_settings set accent = 'neon'$$, '23514', null, 'an unknown accent is refused');

reset role;
select is((select theme from life_settings where user_id = '00000000-0000-0000-0000-0000000000e2'), 'auto',
  'the other row is untouched');

select * from finish();
rollback;
