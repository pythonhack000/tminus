begin;
select plan(5);

insert into opportunities (kind, title, url, apply_deadline, summary, requirements)
values ('hackathon', 'Kiroween 2026', 'https://scan-test.local/kiro', '2026-12-04T22:00:00Z', null, '{"citizenships_excluded":["IR"]}');

-- Scanner runs in fill-only mode: known values win, gaps get filled.
select * from upsert_opportunities('[{"kind":"hackathon","title":"KIROWEEN","url":"https://scan-test.local/kiro","apply_deadline":"2026-12-04T05:00:00Z","summary":"Spooky","prize_usd":100000}]'::jsonb, true);
select is((select apply_deadline from opportunities where url = 'https://scan-test.local/kiro'), '2026-12-04T22:00:00Z'::timestamptz, 'exact deadline is not overwritten by an approximate one');
select is((select title from opportunities where url = 'https://scan-test.local/kiro'), 'Kiroween 2026', 'title kept');
select is((select summary from opportunities where url = 'https://scan-test.local/kiro'), 'Spooky', 'empty summary gets filled');
select is((select prize_usd from opportunities where url = 'https://scan-test.local/kiro'), 100000::numeric, 'empty prize gets filled');
select is((select requirements from opportunities where url = 'https://scan-test.local/kiro'), '{"citizenships_excluded":["IR"]}'::jsonb, 'requirements kept');

select * from finish();
rollback;
