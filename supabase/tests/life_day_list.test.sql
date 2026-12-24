begin;
set local timezone = 'Asia/Dushanbe'; -- his day, or the test fails between midnight and five
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'a2@test.local');
insert into opportunities (id, kind, title, url) values ('00000000-0000-0000-0000-00000000a101', 'job', 'Taken job', 'https://example.org/a1');
insert into tracks (id, user_id, opportunity_id, status) values
  ('00000000-0000-0000-0000-00000000a201', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a101', 'want');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select lives_ok($$insert into day_items (id, title, days) values ('00000000-0000-0000-0000-00000000a301', 'Компания', '{0,2,4}')$$, 'a thing that comes back');
select lives_ok($$insert into day_items (id, title, on_day) values ('00000000-0000-0000-0000-00000000a302', 'Врач', current_date - 1)$$, 'a thing for one day');
select throws_ok($$insert into day_items (title) values ('Ни дня')$$, '23514', null, 'one with no day at all is refused');
select throws_ok($$insert into day_items (title, days) values ('Восьмой день', '{7}')$$, '23514', null, 'a week has seven days');
select is((select jsonb_array_length(move_board(current_date) -> 'items')), 2, 'both are on the board, the late one too');
select isnt((select move_board(current_date) #>> '{tracks,0,took}'), null, 'a track knows when he took it');

select lives_ok($$insert into scenes (kind, note, item_id) values ('own', 'Компания', '00000000-0000-0000-0000-00000000a301')$$, 'his own thing is a scene');
select throws_ok($$insert into scenes (kind, note, item_id) values ('own', 'Компания', '00000000-0000-0000-0000-00000000a301')$$, '23505', null, 'once a day');
select is((select s ->> 'item' from jsonb_array_elements(move_board(current_date) -> 'scenes') s where s ->> 'kind' = 'own'), '00000000-0000-0000-0000-00000000a301', 'the board says which one it was');

delete from day_items where title = 'Компания';
select is((select title from life_scenes(now() - interval '1 day') where kind = 'own'), 'Компания', 'taken off the list, it stays in the past');

reset role;
insert into scenes (user_id, kind, note, item_id, at) values ('00000000-0000-0000-0000-0000000000a1', 'own', 'Врач', '00000000-0000-0000-0000-00000000a302', now() - interval '1 day');
set local role authenticated;
select is((select move_board(current_date) -> 'items'), '[]'::jsonb, 'a thing for one day leaves once it is done');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is((select count(*)::int from day_items), 0, 'things of others are hidden');
select is((select count(*)::int from life_scenes(now() - interval '9 days', '00000000-0000-0000-0000-0000000000a1')), 0, 'and so are their scenes');

select is((select life_history(current_date - 9)), '[]'::jsonb, 'a year with nothing in it is an empty list');
select * from finish();
rollback;
