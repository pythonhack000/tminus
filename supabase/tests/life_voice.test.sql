begin;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'f2@test.local');

select is((select public from storage.buckets where id = 'voice'), false, 'the voice bucket is private');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';

select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner_id) values ('voice', '00000000-0000-0000-0000-0000000000f1/a.webm', '00000000-0000-0000-0000-0000000000f1')$$,
  'the owner uploads into his own folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id) values ('voice', '00000000-0000-0000-0000-0000000000f2/b.webm', '00000000-0000-0000-0000-0000000000f1')$$,
  '42501', null, 'nobody uploads into another folder');
select is((select count(*)::int from storage.objects where bucket_id = 'voice'), 0, 'the app cannot list or read the sounds');
select throws_ok(
  $$update inbox_notes set audio_path = 'x' where true$$,
  '42501', null, 'the app cannot point a note at a sound');

reset role;
select is((select count(*)::int from storage.objects where bucket_id = 'voice'), 1, 'the upload is there for the server');

select * from finish();
rollback;
