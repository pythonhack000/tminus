begin;
select plan(22);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b1', 'b1@test.local');
insert into opportunities (id, kind, title, url) values ('00000000-0000-0000-0000-00000000b101', 'hackathon', 'Taken hack', 'https://example.org/b1');
insert into tracks (id, user_id, opportunity_id, status) values
  ('00000000-0000-0000-0000-00000000b201', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000b101', 'want');
insert into milestones (id, user_id, track_id, title, sort, due_at, evidence, ru) values
  ('00000000-0000-0000-0000-00000000b301', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000b201', 'Working MVP', 0, now() + interval '9 days', null, null),
  ('00000000-0000-0000-0000-00000000b302', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000b201', 'Rules accepted', 1, now() + interval '2 days', 'On Kaggle', '{"t":"Прими правила"}'),
  ('00000000-0000-0000-0000-00000000b303', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000b201', 'Someday', 2, null, null, null);

create function pg_temp.sync(items jsonb) returns int language sql as $$ select sync_projects('00000000-0000-0000-0000-0000000000b1', items) $$;
create function pg_temp.kiosk() returns ideas language sql as $$ select * from ideas where project = 'kiosk' $$;

select is(pg_temp.sync('[{"project":"kiosk","title":"Киоск","pitch":"Касса для киоска","state":"Касса считает","next":"Напечатай чек","blocker":"нет принтера","live":"https://example.org/kiosk"},{"project":"bare"}]'), 2, 'two folders, two projects');
select is((select status::text from pg_temp.kiosk()), 'building', 'a project is being built, with nobody asked to pay');
select is((select title from ideas where project = 'bare'), 'bare', 'one without a name goes by its folder');

select is((select string_agg(distinct kind, ',') from life_events where user_id = '00000000-0000-0000-0000-0000000000b1' and ref in (select id from ideas where project is not null)), 'project', 'a project is not a new idea of the day');
update ideas set title = 'Голый' where project = 'bare';
select is((select title from life_events where ref = (select id from ideas where project = 'bare')), 'Голый', 'the journal follows its name');
insert into ideas (user_id, title) values ('00000000-0000-0000-0000-0000000000b1', 'Мысль');
select is((select kind from life_events where title = 'Мысль'), 'idea', 'and an idea is still an idea');

update ideas set status = 'launched' where project = 'kiosk';
select is(pg_temp.sync('[{"project":"kiosk","state":"Чек печатается","blocker":"","status":"building"}]'), 1, 'the next session reports again');
select is((select state from pg_temp.kiosk()), 'Чек печатается', 'the state is new');
select is((select blocker from pg_temp.kiosk()), null, 'an empty blocker is a blocker gone');
select is((select next_step from pg_temp.kiosk()), 'Напечатай чек', 'what was not sent stays');
select is((select title || '|' || pitch from pg_temp.kiosk()), 'Киоск|Касса для киоска', 'the name and the pitch stay too');
select is((select status::text from pg_temp.kiosk()), 'launched', 'the status he set is his');
select is((select count(*)::int from ideas where project = 'kiosk'), 1, 'and it is still one project');

select is(pg_temp.sync('[{"project":"jam.quiz"}]'), 1, 'a folder may hold several');
select is(pg_temp.sync('[{"project":"jam"}]'), 0, 'and is then not a project of its own');

select throws_ok($$insert into ideas (user_id, title, status) values ('00000000-0000-0000-0000-0000000000b1', 'Просто идея', 'building')$$, 'P0001', null, 'an idea still needs three yes');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select move_board(current_date) #>> '{tracks,0,step,title}'), 'Rules accepted', 'the next step is the one due first');
select is((select move_board(current_date) #>> '{tracks,0,step,say}'), 'Прими правила', 'and it speaks Russian');
select throws_ok($$select sync_projects('00000000-0000-0000-0000-0000000000b1', '[]')$$, '42501', null, 'only the server fills the atlas');
reset role;

update milestones set done_at = now() where id = '00000000-0000-0000-0000-00000000b302';
select is((select ru ->> 't' from milestones where id = '00000000-0000-0000-0000-00000000b302'), 'Прими правила', 'a tick keeps the words');
update milestones set evidence = 'On Kaggle, before 6 Jan' where id = '00000000-0000-0000-0000-00000000b302';
select is((select ru from milestones where id = '00000000-0000-0000-0000-00000000b302'), null, 'new details ask for new words');
update milestones set title = 'Rules', ru = '{"t":"Правила"}' where id = '00000000-0000-0000-0000-00000000b302';
select is((select ru ->> 't' from milestones where id = '00000000-0000-0000-0000-00000000b302'), 'Правила', 'words sent together with the title stay');

select * from finish();
rollback;
