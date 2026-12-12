-- Dec 2026 Phase 4 · a resource the guidance office has not approved, or has taken down, never
-- reaches a student: not on /guides or the home page (direct reads), and not from rank-resources,
-- which reads the table with the student's own token (makeUserClient), so the same rules apply.
-- The function's own filter is tested in supabase/functions/rank-resources/handler.test.js.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Seed: four published resources (…01 to …04) and one draft, 'Sleep and routine' (…05).
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select results_eq($$ select count(*)::int from public.resources $$, $$ values (4) $$,
  'a student reads the four published resources');
select is_empty($$ select id from public.resources where verified_at is null or verified_by is null $$,
  'a student never reads an unapproved resource');
select is_empty($$ select id from public.resources where id = 'bbbbbbb1-0000-4000-8000-000000000005' $$,
  'the seed draft (Sleep and routine) is hidden from a student');
reset role;
set local role anon;
select is_empty($$ select id from public.resources where id = 'bbbbbbb1-0000-4000-8000-000000000005' $$,
  'the seed draft is hidden from a visitor');
reset role;

-- The office takes 'Managing exam pressure' (…01) down
select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select lives_ok($$ select public.unpublish_resource('bbbbbbb1-0000-4000-8000-000000000001') $$,
  'guidance takes a resource down');
reset role;

-- An administrator edit sends 'Talking to family about money worries' (…02) back to the office
select set_config('request.jwt.claims',
  '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select lives_ok($$ update public.resources
                     set attributes = '{"school_work":0,"home_family":4,"future":0,"managing":2}'
                   where id = 'bbbbbbb1-0000-4000-8000-000000000002' $$,
  'admin edits a published resource');
reset role;

select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select is_empty($$ select id from public.resources where id = 'bbbbbbb1-0000-4000-8000-000000000001' $$,
  'the taken-down resource no longer reaches the student');
select is_empty($$ select id from public.resources where id = 'bbbbbbb1-0000-4000-8000-000000000002' $$,
  'the edited resource is hidden until the office approves it again');
select results_eq($$ select id::text from public.resources order by id $$,
  $$ values ('bbbbbbb1-0000-4000-8000-000000000003'), ('bbbbbbb1-0000-4000-8000-000000000004') $$,
  'the student reads only the two still approved');
reset role;
set local role anon;
select results_eq($$ select count(*)::int from public.resources $$, $$ values (2) $$,
  'a visitor reads the same two');
reset role;

-- Approved again, it comes back
select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select ok(public.publish_resource('bbbbbbb1-0000-4000-8000-000000000002') is not null,
  'guidance approves the edited resource');
reset role;
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select results_eq($$ select count(*)::int from public.resources where id = 'bbbbbbb1-0000-4000-8000-000000000002' $$,
  $$ values (1) $$, 'the student reads it again once approved');
reset role;

select * from finish();
rollback;
