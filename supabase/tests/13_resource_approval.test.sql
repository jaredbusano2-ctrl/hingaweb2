-- Phase 15 · the guidance office approves resources (Table 18), and notes are at most 1000
-- characters (Tables 10 and 11, the December 4 data dictionary).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Seed: four published resources (verified by guidance.one) and one draft ('Sleep and routine').
-- Administrator: drafts with and without a link; cannot name a verifier.
select set_config('request.jwt.claims',
  '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select lives_ok($$ insert into public.resources (title, url, attributes)
                   values ('Draft with link', 'https://example.org/d1',
                           '{"school_work":1,"home_family":0,"future":0,"managing":3}') $$,
  'admin adds a draft with a link');
select lives_ok($$ insert into public.resources (title, attributes)
                   values ('Draft without link',
                           '{"school_work":0,"home_family":2,"future":0,"managing":0}') $$,
  'admin adds a draft without a link (drafts may lack one)');
select throws_ok($$ insert into public.resources (title, url, attributes, verified_by)
                    values ('Sneaky', 'https://example.org/s', '{"school_work":1,"home_family":0,"future":0,"managing":0}',
                            '55555555-5555-4555-8555-555555555555') $$,
  '42501', null, 'admin cannot insert a published resource');
select throws_ok($$ select public.publish_resource((select id from public.resources where title = 'Draft with link')) $$,
  '42501', 'not_allowed', 'admin cannot publish');
reset role;

-- Guidance: reads drafts, publishes through publish_resource(), never writes directly
select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select results_eq($$ select count(*)::int from public.resources where verified_at is null $$,
  $$ values (3) $$, 'guidance sees the drafts waiting for approval');
-- (RLS gives guidance no UPDATE policy, so the update reaches no row; checked below as superuser)
update public.resources set title = 'Renamed' where id = (select id from public.resources where title = 'Draft with link');
select throws_ok($$ select public.publish_resource((select id from public.resources where title = 'Draft without link')) $$,
  '23514', 'needs_url', 'a draft without a link cannot be published');
select throws_ok($$ select public.publish_resource('bbbbbbb2-0000-4000-8000-0000000000ff') $$,
  'P0002', 'not_found', 'an unknown resource is reported');
select ok(public.publish_resource((select id from public.resources where title = 'Draft with link')) is not null,
  'guidance publishes the draft');
reset role;
select results_eq($$ select title from public.resources where id = (select id from public.resources where title = 'Draft with link') $$,
  $$ values ('Draft with link') $$, 'guidance cannot edit a resource (its update changed nothing)');
select results_eq($$ select verified_by from public.resources where id = (select id from public.resources where title = 'Draft with link') $$,
  $$ values ('55555555-5555-4555-8555-555555555555'::uuid) $$, 'the approver is the guidance account that published it');
set local role authenticated;
select results_eq(
  $$ select public.publish_resource((select id from public.resources where title = 'Draft with link'))
            = (select verified_at from public.resources where id = (select id from public.resources where title = 'Draft with link')) $$,
  $$ values (true) $$, 'publishing it again changes nothing');
reset role;

-- Anyone can now read it
set local role anon;
select results_eq($$ select count(*)::int from public.resources where id = (select id from public.resources where title = 'Draft with link') $$,
  $$ values (1) $$, 'the published resource reaches students (Tier 1 read)');
select throws_ok($$ select public.publish_resource((select id from public.resources where title = 'Draft without link')) $$,
  '42501', null, 'anon cannot call publish_resource');
reset role;

-- Students cannot publish
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select throws_ok($$ select public.publish_resource((select id from public.resources where title = 'Draft without link')) $$,
  '42501', 'not_allowed', 'a student cannot publish');
select throws_ok($$ select public.unpublish_resource((select id from public.resources where title = 'Draft with link')) $$,
  '42501', 'not_allowed', 'a student cannot unpublish');
reset role;

-- Administrator edits a published resource: it goes back to the office
select set_config('request.jwt.claims',
  '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select lives_ok($$ update public.resources set attributes = '{"school_work":2,"home_family":0,"future":0,"managing":3}'
                   where id = (select id from public.resources where title = 'Draft with link') $$,
  'admin edits the published resource (its tags)');
select results_eq($$ select verified_by is null and verified_at is null from public.resources
                     where id = (select id from public.resources where title = 'Draft with link') $$,
  $$ values (true) $$, 'an edit clears the approval: it waits for the office again');
-- ...and can take a published resource down
select lives_ok($$ select public.unpublish_resource('bbbbbbb1-0000-4000-8000-000000000001') $$,
  'admin takes a resource down');
reset role;
select results_eq($$ select verified_at is null from public.resources where id = 'bbbbbbb1-0000-4000-8000-000000000001' $$,
  $$ values (true) $$, 'the taken-down resource is a draft');

-- Guidance withdraws an approval
select set_config('request.jwt.claims',
  '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;
select lives_ok($$ select public.unpublish_resource('bbbbbbb1-0000-4000-8000-000000000002') $$,
  'guidance withdraws an approval');
reset role;
select results_eq($$ select verified_at is null from public.resources where id = 'bbbbbbb1-0000-4000-8000-000000000002' $$,
  $$ values (true) $$, 'the withdrawn resource is a draft');

-- The verifier is always a guidance account, even for a direct write that bypasses the grants
select throws_ok($$ update public.resources set verified_by = '66666666-6666-4666-8666-666666666666'
                    where id = 'bbbbbbb1-0000-4000-8000-000000000003' $$,
  '42501', 'resources: only an active guidance account can verify a resource',
  'an administrator account cannot be the verifier');

-- Notes: at most 1000 characters (the check-in's and the support request's)
select lives_ok($$ insert into public.checkins (student_id, mood, note)
                   values ('11111111-1111-4111-8111-111111111111', 5, repeat('x', 1000)) $$,
  'a 1000-character check-in note is kept');
select throws_ok($$ insert into public.checkins (student_id, mood, note)
                    values ('11111111-1111-4111-8111-111111111111', 5, repeat('x', 1001)) $$,
  '23514', null, 'a 1001-character check-in note is refused');
select throws_ok($$ insert into public.support_requests (student_id, disclosed, note, concern_type)
                    values ('11111111-1111-4111-8111-111111111111', '{}', repeat('x', 1001), 'academic') $$,
  '23514', null, 'a 1001-character request note is refused');

select * from finish();
rollback;
