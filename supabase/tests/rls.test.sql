begin;
select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');
insert into opportunities (id, kind, title, url) values
  ('10000000-0000-0000-0000-000000000001', 'hackathon', 'Test Hack', 'https://example.com/hack');
insert into tracks (user_id, opportunity_id, status) values
  ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'want'),
  ('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001', 'skip');
insert into opportunity_overrides (user_id, opportunity_id, fields) values
  ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', '{"title":"Mine"}');

set local role anon;
select throws_ok($$select count(*) from opportunities$$, '42501', null, 'anon cannot read opportunities');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*) from tracks where user_id <> '00000000-0000-0000-0000-00000000000a'), 0::bigint, 'user A sees no foreign tracks');
select is((select count(*) from tracks), 1::bigint, 'user A sees only own tracks');
select is((select title from my_opportunities where id = '10000000-0000-0000-0000-000000000001'), 'Mine', 'view applies own override');
select throws_ok(
  $$insert into opportunities (kind, title, url) values ('job', 'x', 'https://example.com/x')$$,
  '42501', null, 'user cannot write the catalogue');

reset role;
update opportunities set apply_deadline = '2026-12-01T00:00:00Z' where id = '10000000-0000-0000-0000-000000000001';
update opportunity_overrides set fields = '{"title":"Mine","apply_deadline":null}' where user_id = '00000000-0000-0000-0000-00000000000a';
set local role authenticated;
select is((select apply_deadline from my_opportunities where id = '10000000-0000-0000-0000-000000000001'), null, 'a cleared override deadline stays cleared');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*) from opportunity_overrides), 0::bigint, 'user B cannot read A overrides');

select * from finish();
rollback;
