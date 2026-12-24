begin;
select plan(6);

-- A row cannot be put in here: only a running realtime server makes the day's partition. So the rules themselves are checked.
select policies_are('realtime', 'messages', array['life_wire_hears', 'life_wire_speaks'], 'two rules and no others');
select policy_cmd_is('realtime', 'messages', 'life_wire_hears', 'select', 'one to hear');
select policy_cmd_is('realtime', 'messages', 'life_wire_speaks', 'insert', 'one to speak');
select policy_roles_are('realtime', 'messages', 'life_wire_hears', array['authenticated'], 'a stranger hears nothing');
select policy_roles_are('realtime', 'messages', 'life_wire_speaks', array['authenticated'], 'and says nothing');
select ok(bool_and(coalesce(qual, with_check) ~ 'realtime\.topic\(\)' and coalesce(qual, with_check) ~ '''life:''::text \|\| .*auth\.uid\(\)'), 'both know the wire by the name of its owner')
from pg_policies where schemaname = 'realtime' and tablename = 'messages';

select * from finish();
rollback;
