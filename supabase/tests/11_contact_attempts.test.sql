-- Phase 14 · Contact attempts, the open-door stage, and the referral target (1.3.2.5, 2.1.3.14;
-- Phase 11 decision 2)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Two requests from Ana (no check-in, so For Review): "academic" takes the attempts, "family" the
-- referral. Guidance can read id and concern_type, so the tests find each request that way.
set local role service_role;
do $$ begin perform public.create_support_request('11111111-1111-4111-8111-111111111111',
  null, null, 'academic', null, 'FR', '{}'); end $$;
do $$ begin perform public.create_support_request('11111111-1111-4111-8111-111111111111',
  null, null, 'family', null, 'FR', '{}'); end $$;
reset role;

select results_eq($$ select contact_attempts::int, referred_to from public.support_requests order by concern_type $$,
  $$ values (0, null::text), (0, null::text) $$, 'a new request has no contact attempts and no referral target');

-- Guidance records attempts one at a time, up to three
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select results_eq($$ select public.record_contact_attempt((select id from public.support_requests where concern_type = 'academic'))::int $$,
  $$ values (1) $$, 'the first attempt returns 1');
select results_eq($$ select public.record_contact_attempt((select id from public.support_requests where concern_type = 'academic'))::int $$,
  $$ values (2) $$, 'the second attempt returns 2');
select results_eq($$ select contact_attempts::int from public.support_queue where concern_type = 'academic' $$,
  $$ values (2) $$, 'the queue shows the attempt count');
select results_eq($$ select (public.open_support_request((select id from public.support_requests where concern_type = 'academic')) ->> 'contact_attempts')::int $$,
  $$ values (2) $$, 'the opened request carries the attempt count');
select results_eq($$ select public.record_contact_attempt((select id from public.support_requests where concern_type = 'academic'))::int $$,
  $$ values (3) $$, 'the third attempt returns 3');
select throws_ok($$ select public.record_contact_attempt((select id from public.support_requests where concern_type = 'academic')) $$,
  '23514', 'contact_attempts_max', 'a fourth attempt is refused');
select throws_ok($$ update public.support_requests set contact_attempts = 0 $$,
  '42501', null, 'the count cannot be set directly (only the function changes it)');
select throws_ok($$ select public.record_contact_attempt(gen_random_uuid()) $$,
  'P0002', 'not_found', 'an unknown request is not found');
reset role;
select results_eq(
  $$ select count(*)::int from public.staff_access_audit
      where action = 'contact_attempt' and request_id = (select id from public.support_requests where concern_type = 'academic') $$,
  $$ values (3) $$, 'each attempt wrote one contact_attempt audit row');
select results_eq(
  $$ select distinct actor_id from public.staff_access_audit where action = 'contact_attempt' $$,
  $$ values ('55555555-5555-4555-8555-555555555555'::uuid) $$, 'the audit names the guidance staff member');

-- The guard: up by exactly one, even for the database owner
select throws_ok($$ update public.support_requests set contact_attempts = 2
                    where id = (select id from public.support_requests where concern_type = 'family') $$,
  '23514', null, 'the count cannot jump by more than one');

-- Students and administrators cannot record attempts
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select throws_ok($$ select public.record_contact_attempt('00000000-0000-4000-8000-000000000000') $$,
  '42501', null, 'a student cannot record a contact attempt');
reset role;
set local request.jwt.claims = '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select throws_ok($$ select public.record_contact_attempt('00000000-0000-4000-8000-000000000000') $$,
  '42501', null, 'an administrator cannot record a contact attempt');
reset role;

-- The student sees the open-door stage after three attempts (and never the count)
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
-- (students cannot read support_requests, so compare the set of stages: academic, family)
select results_eq(
  $$ select array_agg(e ->> 'stage' order by e ->> 'stage') from jsonb_array_elements(public.my_support_requests()) e $$,
  $$ values (array['open_door', 'sent']) $$, 'after three attempts the student sees the open-door stage');
select ok(not (public.my_support_requests() -> 0 ? 'contact_attempts'),
  'the attempt count itself never reaches the student');
reset role;

-- Referral target: required when marking as referred, one of four values, audited
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select throws_ok($$ update public.support_requests set status = 'referred'
                    where id = (select id from public.support_requests where concern_type = 'family') $$,
  '23514', null, 'marking as referred without a target is refused');
select throws_ok($$ update public.support_requests set status = 'referred', referred_to = 'a counselor I know'
                    where id = (select id from public.support_requests where concern_type = 'family') $$,
  '23514', null, 'the target is one of the four fixed values (no free text)');
select lives_ok($$ update public.support_requests set status = 'referred', referred_to = 'ipbm'
                   where id = (select id from public.support_requests where concern_type = 'family') $$,
  'guidance marks a request as referred to IPBM');
select lives_ok($$ update public.support_requests set referred_to = 'hotline'
                   where id = (select id from public.support_requests where concern_type = 'family') $$,
  'guidance corrects the target');
select results_eq($$ select referred_to from public.support_queue where concern_type = 'family' $$,
  $$ values ('hotline'::text) $$, 'the queue shows the referral target');
reset role;
select results_eq(
  $$ select count(*)::int from public.staff_access_audit
      where action = 'referral' and request_id = (select id from public.support_requests where concern_type = 'family') $$,
  $$ values (2) $$, 'the referral and the corrected target each wrote one referral audit row');

-- A resolved request takes no more attempts; the student then sees it closed
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select lives_ok($$ update public.support_requests set status = 'resolved'
                   where id = (select id from public.support_requests where concern_type = 'academic') $$, 'guidance resolves');
select throws_ok($$ select public.record_contact_attempt((select id from public.support_requests where concern_type = 'academic')) $$,
  '23514', 'request_closed', 'a resolved request takes no contact attempts');
reset role;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select results_eq(
  $$ select array_agg(e ->> 'stage' order by e ->> 'stage') from jsonb_array_elements(public.my_support_requests()) e $$,
  $$ values (array['closed', 'seen']) $$, 'resolved wins over the open-door stage (family is referred: seen)');
reset role;

-- Overdue: a contact attempt after the follow-up date was set clears "follow-up overdue"
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select lives_ok($$ update public.support_requests set status = 'reviewed', follow_up_at = now() - interval '1 day'
                   where id = (select id from public.support_requests where concern_type = 'family') $$,
  'guidance sets a follow-up date that has passed');
reset role;
-- (inside one transaction now() is constant; move the earlier rows back as superuser so the next
-- attempt comes after the follow-up was set, as it would in real time)
alter table public.staff_access_audit disable trigger staff_access_audit_no_update;
update public.staff_access_audit set created_at = now() - interval '2 days'
  where request_id = (select id from public.support_requests where concern_type = 'family');
alter table public.staff_access_audit enable trigger staff_access_audit_no_update;
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select results_eq($$ select is_overdue from public.support_queue where concern_type = 'family' $$,
  $$ values (true) $$, 'a passed follow-up date with no action since is overdue');
select lives_ok($$ select public.record_contact_attempt((select id from public.support_requests where concern_type = 'family')) $$,
  'guidance records a contact attempt');
select results_eq($$ select is_overdue from public.support_queue where concern_type = 'family' $$,
  $$ values (false) $$, 'a contact attempt counts as follow-up action');
reset role;

select * from finish();
rollback;
