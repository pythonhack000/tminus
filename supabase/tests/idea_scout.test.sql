begin;
select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@test.local');

select is(add_found_ideas('00000000-0000-0000-0000-0000000000e1', $$[
  {"title": "Slotly", "pitch": "salon booking", "niche": "beauty", "source_name": "hn", "source_url": "https://slotly.app",
   "signal": "Show HN, 40 points", "score": 80, "fit": "beauty niche", "title_key": "slotly", "donor_url": null},
  {"title": "Washly", "niche": "car service", "source_name": "producthunt", "source_url": "https://washly.app",
   "signal": "Product Hunt launch", "score": 60, "fit": "car service niche", "title_key": "washly",
   "donor_url": "https://github.com/x/washly"}
]$$::jsonb), 2, 'new finds are filed');

select is((select status::text || '/' || origin from ideas where source_url = 'https://slotly.app'), 'new/auto', 'a find lands as a new auto idea');

select is(add_found_ideas('00000000-0000-0000-0000-0000000000e1', $$[
  {"title": "Slotly again", "source_name": "github", "source_url": "https://slotly.app", "score": 70, "title_key": "slotly again"},
  {"title": "Slotly", "source_name": "github", "source_url": "https://github.com/x/slotly", "score": 70, "title_key": "slotly"}
]$$::jsonb), 0, 'the same link or the same name is not filed twice');

update ideas set status = 'dismissed' where source_url = 'https://washly.app';
select is(add_found_ideas('00000000-0000-0000-0000-0000000000e1', $$[
  {"title": "Washly", "source_name": "hn", "source_url": "https://washly.app", "score": 90, "title_key": "washly"}
]$$::jsonb), 0, 'a dismissed find never comes back');

select is(add_found_ideas('00000000-0000-0000-0000-0000000000e2', $$[
  {"title": "Slotly", "source_name": "hn", "source_url": "https://slotly.app", "score": 80, "title_key": "slotly"}
]$$::jsonb), 1, 'dedupe is per owner');

select throws_ok($$insert into ideas (user_id, title, source_url) values ('00000000-0000-0000-0000-0000000000e1', 'x', 'javascript:alert(1)')$$,
  '23514', null, 'only http links are stored');
select throws_ok($$insert into ideas (user_id, title, origin) values ('00000000-0000-0000-0000-0000000000e1', 'x', 'starter')$$,
  '23514', null, 'an owned idea cannot pose as a starter');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select is((select count(*) from ideas where origin = 'auto'), 2::bigint, 'the owner sees his own finds only');
update ideas set status = 'spark' where source_url = 'https://slotly.app';
select is((select status::text from ideas where source_url = 'https://slotly.app'), 'spark', 'the owner can take a find');
select throws_ok($$select add_found_ideas('00000000-0000-0000-0000-0000000000e1', '[]'::jsonb)$$,
  '42501', null, 'the app cannot call the scout insert');
reset role;

select * from finish();
rollback;
