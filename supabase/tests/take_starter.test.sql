begin;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local');
insert into ideas (id, user_id, origin, title, pitch, niche, edge, next_step, signal) values
  ('97000000-0000-0000-0000-000000000001', null, 'starter', 'Lease reader', 'Reads a lease and flags traps.', 'Renters',
   'Lawyers cost too much', 'Collect 20 real leases', 'Simple: one person, 2 to 4 weeks');

set local role anon;
select throws_ok($$select take_starter('97000000-0000-0000-0000-000000000001')$$, '42501', null, 'anon cannot take a starter');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select throws_ok($$select take_starter('97000000-0000-0000-0000-0000000000ff')$$, 'P0001', 'starter not found', 'an unknown starter is refused');

create temp table taken as select take_starter('97000000-0000-0000-0000-000000000001') as id;
grant select on taken to authenticated;

select results_eq($$select user_id, title, edge, next_step, from_starter, status::text from ideas where id = (select id from taken)$$,
  $$values ('00000000-0000-0000-0000-0000000000e1'::uuid, 'Lease reader'::text, 'Lawyers cost too much'::text,
            'Collect 20 real leases'::text, '97000000-0000-0000-0000-000000000001'::uuid, 'spark'::text)$$,
  'the starter is copied into his own ideas');
select is(take_starter('97000000-0000-0000-0000-000000000001'), (select id from taken), 'a second tap returns the same idea');
select is((select count(*) from ideas where from_starter = '97000000-0000-0000-0000-000000000001'), 1::bigint, 'no duplicate idea');

reset role;
select is((select o.kind::text from ideas i join opportunities o on o.id = i.opportunity_id where i.id = (select id from taken)),
  'product', 'the idea gets a product track');
select is((select t.status::text from ideas i join tracks t on t.opportunity_id = i.opportunity_id where i.id = (select id from taken)),
  'in_progress', 'the track is in progress');
select results_eq($$select m.title, (m.due_at at time zone 'Asia/Dushanbe')::time, m.done_at is null
                      from ideas i join tracks t on t.opportunity_id = i.opportunity_id join milestones m on m.track_id = t.id
                     where i.id = (select id from taken)$$,
  $$values ('Collect 20 real leases'::text, '18:00'::time, true)$$, 'the first step is the starter''s, due at 18:00 Dushanbe');
select ok((select m.due_at - now() between interval '6 days' and interval '8 days'
             from ideas i join tracks t on t.opportunity_id = i.opportunity_id join milestones m on m.track_id = t.id
            where i.id = (select id from taken)), 'the first step is due in about a week');

-- Start building joins the same track instead of opening a second one.
update ideas set owners_asked = 3, owners_yes = 3 where id = (select id from taken);
select start_idea_track((select id from taken), now() + interval '20 days', '00000000-0000-0000-0000-0000000000e1');
select is((select count(*) from tracks where user_id = '00000000-0000-0000-0000-0000000000e1'), 1::bigint, 'building reuses the starter''s track');
select is((select count(*) from milestones where user_id = '00000000-0000-0000-0000-0000000000e1'), 7::bigint,
  'the first step stays and the build steps are added');

select * from finish();
rollback;
