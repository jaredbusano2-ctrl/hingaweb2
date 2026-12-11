-- Dec 2026 · decision 4: the audit trail records what a status change or a referral changed to, in
-- fixed values only (the four workflow states, the four referral targets), and stays append-only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- One request from Ana (no check-in, so For Review). Guidance can read id and concern_type.
set local role service_role;
do $$ begin perform public.create_support_request('11111111-1111-4111-8111-111111111111',
  null, null, 'academic', null, 'FR', '{}'); end $$;
reset role;

-- Guidance works the request through every kind of change
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select lives_ok($$ select public.open_support_request((select id from public.support_requests where concern_type = 'academic')) $$,
  'guidance opens the request');
update public.support_requests set status = 'reviewed' where concern_type = 'academic';
update public.support_requests set status = 'referred', referred_to = 'guidance_office' where concern_type = 'academic';
update public.support_requests set referred_to = 'ipbm' where concern_type = 'academic';
update public.support_requests set follow_up_at = now() + interval '2 days' where concern_type = 'academic';
select lives_ok($$ select public.record_contact_attempt((select id from public.support_requests where concern_type = 'academic')) $$,
  'guidance records a contact attempt');
update public.support_requests set status = 'resolved' where concern_type = 'academic';
select bag_eq(
  $$ select action, new_value from public.staff_access_audit
      where request_id = (select id from public.support_requests where concern_type = 'academic') $$,
  $$ values ('view_request', null::text), ('state_change', 'reviewed'), ('referral', 'guidance_office'),
            ('referral', 'ipbm'), ('follow_up', null), ('contact_attempt', null), ('state_change', 'resolved') $$,
  'each status change records the new state, each referral its target, and nothing else gets a value');
select throws_ok(
  $$ insert into public.staff_access_audit (actor_id, request_id, action, new_value)
     values ('55555555-5555-4555-8555-555555555555',
             (select id from public.support_requests where concern_type = 'academic'), 'view_request', null) $$,
  '42501', null, 'the client cannot write new_value (no INSERT grant on the column)');
reset role;

-- Only fixed values, and only on the matching action
select col_type_is('public', 'staff_access_audit', 'new_value', 'character varying(22)',
  'new_value is VARCHAR(22), the data dictionary style (external_professionals is 22 characters)');
select throws_ok(
  $$ insert into public.staff_access_audit (actor_id, request_id, action, new_value)
     values ('55555555-5555-4555-8555-555555555555',
             (select id from public.support_requests where concern_type = 'academic'),
             'state_change', 'called her at home') $$,
  '23514', null, 'free text is refused');
select throws_ok(
  $$ insert into public.staff_access_audit (actor_id, request_id, action, new_value)
     values ('55555555-5555-4555-8555-555555555555',
             (select id from public.support_requests where concern_type = 'academic'),
             'state_change', 'Talked to her about home') $$,
  '22001', null, 'and nothing longer than 22 characters fits');
select throws_ok(
  $$ insert into public.staff_access_audit (actor_id, request_id, action, new_value)
     values ('55555555-5555-4555-8555-555555555555',
             (select id from public.support_requests where concern_type = 'academic'), 'tag', 'green') $$,
  '23514', null, 'an office tag never reaches the audit trail (hard rule 2)');
select throws_ok(
  $$ insert into public.staff_access_audit (actor_id, request_id, action, new_value)
     values ('55555555-5555-4555-8555-555555555555',
             (select id from public.support_requests where concern_type = 'academic'), 'referral', 'reviewed') $$,
  '23514', null, 'a referral records a target, not a state');
select throws_ok(
  $$ insert into public.staff_access_audit (actor_id, request_id, action, new_value)
     values ('55555555-5555-4555-8555-555555555555',
             (select id from public.support_requests where concern_type = 'academic'), 'state_change', 'ipbm') $$,
  '23514', null, 'a status change records a state, not a target');

-- Still append-only, for every role including the database owner
select throws_ok($$ update public.staff_access_audit set new_value = 'pending' where new_value = 'reviewed' $$,
  '42501', null, 'audit rows cannot be changed');
select throws_ok($$ delete from public.staff_access_audit where new_value = 'resolved' $$,
  '42501', null, 'audit rows cannot be deleted');

-- The student never sees the audit trail
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select is_empty($$ select id from public.staff_access_audit $$, 'a student reads no audit rows');
reset role;

select * from finish();
rollback;
