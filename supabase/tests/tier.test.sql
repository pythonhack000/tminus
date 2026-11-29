begin;
select plan(4);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@test.local');

-- The scanner can now carry participants and themes, and fill them in later.
select * from upsert_opportunities('[{"kind":"hackathon","title":"T","url":"https://tier-test.local/t","participants":20288,"themes":["Machine Learning/AI","Open Ended"]}]'::jsonb, false);
select is((select participants from opportunities where url = 'https://tier-test.local/t'), 20288, 'participants stored');
select is((select themes from opportunities where url = 'https://tier-test.local/t'), array['Machine Learning/AI','Open Ended'], 'themes stored');
select * from upsert_opportunities('[{"kind":"hackathon","title":"T","url":"https://tier-test.local/t","participants":21000}]'::jsonb, true);
select is((select participants from opportunities where url = 'https://tier-test.local/t'), 21000, 'fill-only refreshes the live participant count');

select is((select participants from bot_radar('00000000-0000-0000-0000-00000000000a', 500) where url = 'https://tier-test.local/t'), 21000, 'radar feed carries participants');

select * from finish();
rollback;
