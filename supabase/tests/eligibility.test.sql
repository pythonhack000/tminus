begin;
select plan(8);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@test.local');
insert into profile (user_id, citizenships, is_student, grad_year, english_certs)
  values ('00000000-0000-0000-0000-00000000000a', '{TJ,RU}', true, 2029, '{}');

create function pg_temp.check_req(req jsonb) returns table (verdict verdict, reason text) language plpgsql as $$
declare oid uuid;
begin
  insert into opportunities (kind, title, url, requirements)
  values ('internship', 'x', 'https://example.com/' || gen_random_uuid(), req) returning id into oid;
  return query select * from compute_eligibility('00000000-0000-0000-0000-00000000000a', oid);
end $$;

select is((select verdict from pg_temp.check_req('{"citizenships_allowed":["US"]}')), 'no', 'US-only is no');
select matches((select reason from pg_temp.check_req('{"citizenships_allowed":["US"]}')), 'citizenship', 'reason names citizenship');
select is((select verdict from pg_temp.check_req('{"citizenships_allowed":["RU"]}')), 'yes', 'Russia allowed is yes');
select is((select verdict from pg_temp.check_req('{"citizenships_excluded":["RU","TJ"]}')), 'no', 'both passports excluded is no');
select is((select verdict from pg_temp.check_req('{"students_only":true}')), 'yes', 'students only is yes');
select is((select (verdict, reason)::text from pg_temp.check_req('{"english_cert_required":true}')), '(maybe,"needs IELTS/TOEFL")', 'english cert is maybe');
select is((select verdict from pg_temp.check_req('{"max_year":2027}')), 'no', 'graduation cap 2027 is no');
select is((select (verdict, reason)::text from pg_temp.check_req('{}')), '(maybe,"requirements not verified")', 'empty requirements is maybe');

select * from finish();
rollback;
