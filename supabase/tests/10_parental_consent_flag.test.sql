-- Phase 11 decision 6 · parental_consent_required(): the school's answer on parental consent after
-- the study is one switch. Seed: Ana (11111111) has both consents; Paolo (33333333) has assent only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

select is(public.parental_consent_required(), true, 'during the study a parent''s consent is required');
select is(public.student_has_tier2('11111111-1111-4111-8111-111111111111'), true,
  'both consents: Tier 2');
select is(public.student_has_tier2('33333333-3333-4333-8333-333333333333'), false,
  'assent only: no Tier 2 while the switch is on');
select is(public.student_has_tier2('22222222-2222-4222-8222-222222222222'), false,
  'no assent: no Tier 2');

-- The school says parental consent is not needed after the study: the one-line change.
create or replace function public.parental_consent_required()
returns boolean language sql stable set search_path = ''
as $$ select false $$;

select is(public.student_has_tier2('33333333-3333-4333-8333-333333333333'), true,
  'switch off: assent alone gives Tier 2');
select is(public.student_has_tier2('22222222-2222-4222-8222-222222222222'), false,
  'switch off: assent is still required');

set local request.jwt.claims = '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select is(public.current_student_has_tier2(), true, 'the student''s own check follows the switch');
reset role;

set local role anon;
select throws_ok($$ select public.parental_consent_required() $$, '42501', null,
  'visitors cannot call the switch');
reset role;

select * from finish();
rollback;
