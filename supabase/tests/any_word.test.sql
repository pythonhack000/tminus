begin;
select plan(22);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local'), ('00000000-0000-0000-0000-0000000000e2', 'e2@test.local');
insert into opportunities (id, kind, title, url) values ('00000000-0000-0000-0000-00000000e001', 'hackathon', 'Hack', 'https://hack.test/');
insert into tracks (id, user_id, opportunity_id, status) values ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000e001', 'in_progress');
insert into milestones (id, user_id, track_id, title) values ('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000e002', 'Application sent');
insert into incomes (id, user_id, kind, title, amount, currency, received_on) values
  ('00000000-0000-0000-0000-00000000e004', '00000000-0000-0000-0000-0000000000e1', 'swarm', 'Сайт', 500, 'TJS', '2026-12-20'),
  ('00000000-0000-0000-0000-00000000e005', '00000000-0000-0000-0000-0000000000e2', 'swarm', 'Чужой', 900, 'TJS', '2026-12-20');
insert into scenes (id, user_id, kind, note) values ('00000000-0000-0000-0000-00000000e006', '00000000-0000-0000-0000-0000000000e1', 'body', 'Футбол');
insert into ideas (id, user_id, origin, status, title, pitch) values ('00000000-0000-0000-0000-00000000e007', '00000000-0000-0000-0000-0000000000e1', 'owner', 'spark', 'Касса', '');
insert into day_marks (user_id, day, what) values ('00000000-0000-0000-0000-0000000000e1', '2026-12-25', 'fajr');
insert into inbox_notes (id, user_id, kind, body) values ('00000000-0000-0000-0000-00000000e500', '00000000-0000-0000-0000-0000000000e1', 'text', 'всё сразу');
create temp table before as
  select (select jsonb_agg(to_jsonb(i) order by i.id) from incomes i where user_id = '00000000-0000-0000-0000-0000000000e1') as incomes,
         (select to_jsonb(t) - 'updated_at' from tracks t where id = '00000000-0000-0000-0000-00000000e002') as track,
         (select jsonb_agg(to_jsonb(s)) from scenes s where user_id = '00000000-0000-0000-0000-0000000000e1') as scenes;

create temp table told as select tell_note('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000e500', 'gemini', '[
  {"kind":"change","title":"Сайт","facts":{"row":"00000000-0000-0000-0000-00000000e004","what":"income","cols":{"amount":700,"user_id":"00000000-0000-0000-0000-0000000000e2"}}},
  {"kind":"change","title":"Чужой","facts":{"row":"00000000-0000-0000-0000-00000000e005","what":"income","cols":{"amount":1}}},
  {"kind":"drop","title":"Чужой","facts":{"row":"00000000-0000-0000-0000-00000000e005","what":"income"}},
  {"kind":"change","title":"Касса","facts":{"row":"00000000-0000-0000-0000-00000000e007","what":"idea","cols":{"status":"shelved"}}},
  {"kind":"change","title":"x","facts":{"row":"00000000-0000-0000-0000-00000000e007","what":"users","cols":{"status":"shelved"}}},
  {"kind":"drop","title":"Футбол","facts":{"row":"00000000-0000-0000-0000-00000000e006","what":"scene"}},
  {"kind":"pray","title":"Намаз","facts":{"which":["fajr","dhuhr"],"on":true,"day":"2026-12-25"}},
  {"kind":"stage","title":"Hack","facts":{"track":"00000000-0000-0000-0000-00000000e002","to":"won","usd":200}},
  {"kind":"change","title":"Сайт","facts":{"row":"00000000-0000-0000-0000-00000000e004","what":"income","cols":{"paid":100000}}},
  {"kind":"set","title":"Тема","facts":{"what":"theme","to":"dark"}}
]') as deeds;

select is((select jsonb_array_length(deeds) from told), 6, 'what is not his, is no such thing or cannot be so is left alone, and the rest is done');
select is((select amount from incomes where id = '00000000-0000-0000-0000-00000000e004'), 700::numeric, 'a sum is corrected');
select is((select user_id from incomes where id = '00000000-0000-0000-0000-00000000e004'), '00000000-0000-0000-0000-0000000000e1'::uuid, 'and nothing but what a word may touch');
select is((select amount from incomes where id = '00000000-0000-0000-0000-00000000e005'), 900::numeric, 'the stranger''s stays');
select is((select status::text from ideas where id = '00000000-0000-0000-0000-00000000e007'), 'shelved', 'an idea is put away');
select is((select count(*)::int from scenes where id = '00000000-0000-0000-0000-00000000e006'), 0, 'what he did not do is unticked');
select is((select count(*)::int from day_marks where user_id = '00000000-0000-0000-0000-0000000000e1'), 2, 'prayers are marked');
select is((select facts -> 'moved' from note_deeds where kind = 'pray'), '["dhuhr"]'::jsonb, 'the one marked before is not hers to take back');
select is((select status::text from tracks where id = '00000000-0000-0000-0000-00000000e002'), 'accepted', 'a win is a win');
select is((select amount from incomes where track_id = '00000000-0000-0000-0000-00000000e002'), 200::numeric, 'and the prize is waited for');
select ok((select done_at is not null from milestones where id = '00000000-0000-0000-0000-00000000e003'), 'it had been sent before that');
select is((select theme from life_settings where user_id = '00000000-0000-0000-0000-0000000000e1'), 'dark', 'the theme is changed');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select throws_ok($$select life_cut('00000000-0000-0000-0000-0000000000e1', 'income', '00000000-0000-0000-0000-00000000e004')$$, '42501', null, 'the tools are not for the app');
select is((select bool_and(untell(id)) from note_deeds), true, 'all of it can be taken back');
reset role;
select is((select jsonb_agg(to_jsonb(i) order by i.id) from incomes i where user_id = '00000000-0000-0000-0000-0000000000e1'), (select incomes from before), 'the money is as it was, the prize is gone');
select is((select to_jsonb(t) - 'updated_at' from tracks t where id = '00000000-0000-0000-0000-00000000e002'), (select track from before), 'so is the application');
select is((select done_at from milestones where id = '00000000-0000-0000-0000-00000000e003'), null, 'and its step');
select is((select jsonb_agg(to_jsonb(s)) from scenes s where user_id = '00000000-0000-0000-0000-0000000000e1'), (select scenes from before), 'the workout is back');
select is((select status::text from ideas where id = '00000000-0000-0000-0000-00000000e007'), 'spark', 'the idea too');
select is((select string_agg(what, ',') from day_marks where user_id = '00000000-0000-0000-0000-0000000000e1'), 'fajr', 'only the prayer he had marked himself stays');
select is((select theme from life_settings where user_id = '00000000-0000-0000-0000-0000000000e1'), 'auto', 'the theme is what it was');
select ok(not has_function_privilege('authenticated', 'public.life_put(uuid, text, uuid, jsonb)', 'execute'), 'nobody writes past his own rows');

select * from finish();
rollback;
