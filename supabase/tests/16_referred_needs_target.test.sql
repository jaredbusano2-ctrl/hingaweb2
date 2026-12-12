-- Dec 2026 · decision 3: a referred request always names its target, whatever the write
-- (support_requests_referred_needs_target, migration 20261212000300).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

select is(
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.support_requests'::regclass
      and conname = 'support_requests_referred_needs_target'),
  'CHECK (((status <> ''referred''::text) OR (referred_to IS NOT NULL)))',
  'the rule is exactly: status <> referred OR referred_to IS NOT NULL');

-- Two requests from Ana (no check-in, so For Review): academic gets referred, peer is resolved
-- without a referral.
set local role service_role;
do $$ begin
  perform public.create_support_request('11111111-1111-4111-8111-111111111111',
    null, null, 'academic', null, 'FR', '{}');
  perform public.create_support_request('11111111-1111-4111-8111-111111111111',
    null, null, 'peer', null, 'FR', '{}');
end $$;
reset role;

-- An insert cannot create a referred request without a target (the trigger never checked inserts)
select throws_ok(
  $$ insert into public.support_requests (student_id, disclosed, status, concern_type)
     values ('11111111-1111-4111-8111-111111111111', '{}', 'referred', 'family') $$,
  '23514',
  'new row for relation "support_requests" violates check constraint "support_requests_referred_needs_target"',
  'an insert of a referred request without a target is refused');
select lives_ok(
  $$ insert into public.support_requests (student_id, disclosed, status, referred_to, concern_type)
     values ('11111111-1111-4111-8111-111111111111', '{}', 'referred', 'hotline', 'family') $$,
  'an insert of a referred request with a target is accepted');

-- Guidance works the requests (aal2)
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select lives_ok(
  $$ update public.support_requests set status = 'referred', referred_to = 'ipbm'
      where concern_type = 'academic' $$,
  'guidance marks a request as referred to IPBM');
select throws_ok(
  $$ update public.support_requests set referred_to = null where concern_type = 'academic' $$,
  '23514',
  'new row for relation "support_requests" violates check constraint "support_requests_referred_needs_target"',
  'the target cannot be cleared while the request stays referred (the gap the trigger left)');
select lives_ok(
  $$ update public.support_requests set referred_to = 'external_professionals'
      where concern_type = 'academic' $$,
  'the target can still change to another of the four');
select lives_ok(
  $$ update public.support_requests set status = 'resolved' where concern_type = 'academic' $$,
  'a referred request can be resolved; it keeps its target');
select lives_ok(
  $$ update public.support_requests set status = 'resolved' where concern_type = 'peer' $$,
  'a request resolved without a referral needs no target');
reset role;

select results_eq(
  $$ select concern_type, status, referred_to from public.support_requests
      where student_id = '11111111-1111-4111-8111-111111111111'
        and concern_type in ('academic', 'peer', 'family')
      order by concern_type $$,
  $$ values ('academic', 'resolved', 'external_professionals'),
            ('family', 'referred', 'hotline'),
            ('peer', 'resolved', null::text) $$,
  'the referred request names its target; the others keep what they had');

select * from finish();
rollback;
