begin;
select plan(14);

-- Critical 1: two spellings of one opportunity in one batch (already normalized to one url).
select lives_ok(
  $$select * from upsert_opportunities('[
    {"kind":"hackathon","title":"A","url":"https://x.dev/p","apply_deadline":"2026-12-20T00:00:00Z","summary":"first"},
    {"kind":"hackathon","title":"A again","url":"https://x.dev/p"}
  ]'::jsonb)$$,
  'duplicate urls in one batch do not fail');
select is((select count(*) from opportunities where url = 'https://x.dev/p'), 1::bigint, 'one row for both');

-- Critical 2: a later source without a field keeps the earlier value.
insert into opportunities (kind, title, url, apply_deadline, summary, requirements, status)
values ('internship', 'B', 'https://y.dev/b', '2026-12-15T00:00:00Z', 'kept', '{"citizenships_allowed":["RU"]}', 'closed');
select * from upsert_opportunities('[{"kind":"internship","title":"B renamed","url":"https://y.dev/b"}]'::jsonb);
select is((select apply_deadline from opportunities where url = 'https://y.dev/b'), '2026-12-15T00:00:00Z'::timestamptz, 'deadline kept');
select is((select summary from opportunities where url = 'https://y.dev/b'), 'kept', 'summary kept');
select is((select requirements from opportunities where url = 'https://y.dev/b'), '{"citizenships_allowed":["RU"]}'::jsonb, 'requirements kept');
select is((select status::text from opportunities where url = 'https://y.dev/b'), 'closed', 'closed status kept');
select is((select title from opportunities where url = 'https://y.dev/b'), 'B renamed', 'present fields update');

-- New rows get defaults; existing flag is reported.
select is(
  (select array_agg(existed order by url) from upsert_opportunities('[{"kind":"job","title":"C","url":"https://z.dev/c"},{"kind":"internship","title":"B","url":"https://y.dev/b"}]'::jsonb)),
  array[true, false], 'reports which rows existed');
select is((select (status::text, requirements) from opportunities where url = 'https://z.dev/c')::text, '(open,{})', 'new row gets defaults');

-- What the card tells about the prizes.
select upsert_opportunities('[{"kind":"hackathon","title":"D","url":"https://w.dev/d","brief":{"about":"first","win_usd":3000}}]'::jsonb);
select is((select brief ->> 'about' from opportunities where url = 'https://w.dev/d'), 'first', 'a new row keeps its brief');
select upsert_opportunities('[{"kind":"hackathon","title":"D","url":"https://w.dev/d","brief":{"about":"second"}}]'::jsonb, true);
select is((select brief ->> 'about' from opportunities where url = 'https://w.dev/d'), 'first', 'filling the gaps leaves a brief alone');
select upsert_opportunities('[{"kind":"hackathon","title":"D","url":"https://w.dev/d"}]'::jsonb);
select is((select brief ->> 'about' from opportunities where url = 'https://w.dev/d'), 'first', 'a source without a brief keeps it');
select upsert_opportunities('[{"kind":"hackathon","title":"D","url":"https://w.dev/d","brief":{"about":"third"}}]'::jsonb);
select is((select brief ->> 'about' from opportunities where url = 'https://w.dev/d'), 'third', 'a newer brief takes its place');
select is((select brief ->> 'about' from my_opportunities where url = 'https://w.dev/d'), 'third', 'the cards read it');

select * from finish();
rollback;
