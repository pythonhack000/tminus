begin;
select plan(7);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a7', 'a7@test.local');
insert into ideas (id, user_id, title, owners_asked, owners_yes) values
  ('97000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a7', 'Washly', 4, 2);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a7","role":"authenticated"}';

select lives_ok($$update ideas set yes_prices = '{120,200}' where id = '97000000-0000-0000-0000-000000000001'$$,
  'one price per yes is kept');
select throws_ok($$update ideas set yes_prices = '{120,200,150}' where id = '97000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'more prices than owners who said yes are refused');
select throws_ok($$update ideas set yes_prices = '{-5}' where id = '97000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'a negative price is refused');
select throws_ok($$update ideas set yes_prices = '{120,null}' where id = '97000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'an empty price slot is refused');
select throws_ok($$update ideas set owners_yes = 1 where id = '97000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'yes cannot drop below the prices already named');

update ideas set yes_prices = '{500,600}' where id = '97000000-0000-0000-0000-000000000001';
select throws_ok($$update ideas set status = 'building' where id = '97000000-0000-0000-0000-000000000001'$$,
  'P0001', 'Talk to at least 3 owners first: 2 of 3 said yes', 'high prices do not lift the three-yes gate');

update ideas set owners_yes = 3, yes_prices = '{500,600,0}' where id = '97000000-0000-0000-0000-000000000001';
select lives_ok($$update ideas set status = 'building' where id = '97000000-0000-0000-0000-000000000001'$$,
  'three yes open Building, a free yes included');

select * from finish();
rollback;
