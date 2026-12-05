-- Phase 12 · the journal (1.3.2.6): check-in notes are read only through my_journal(), and only
-- within 10 minutes of an email code (the JWT's amr claim, method "otp").
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Ana has two notes and one check-in without a note; Sam has one note
insert into public.checkins (id, student_id, c1, c2, c3, c4, mood, stress, note)
values ('ccccccc1-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 4, 3, 2, 3, 2, 4, 'first private note'),
       ('ccccccc1-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 2, 2, 2, 2, 3, 3, null),
       ('ccccccc1-0000-4000-8000-000000000004', '44444444-4444-4444-8444-444444444444', 1, 1, 1, 1, 3, 3, 'sam note');
insert into public.checkins (id, student_id, mood, note)
values ('ccccccc1-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 5, 'a good day');
-- (the stamp trigger gives every row the transaction time; spread them out as superuser)
update public.checkins set created_at = now() - interval '2 days' where id = 'ccccccc1-0000-4000-8000-000000000001';
update public.checkins set created_at = now() - interval '1 day' where id = 'ccccccc1-0000-4000-8000-000000000002';

-- A session signed in with an email code just now
select set_config('request.jwt.claims', jsonb_build_object(
  'sub', '11111111-1111-4111-8111-111111111111', 'role', 'authenticated', 'aal', 'aal1',
  'amr', jsonb_build_array(jsonb_build_object('method', 'otp', 'timestamp', extract(epoch from now())::bigint)))::text, true);
set local role authenticated;
select throws_ok($$ select note from public.checkins $$, '42501', null,
  'the note column cannot be read directly, even by its owner');
select results_eq(
  $$ select count(*)::int from (select id, student_id, c1, c2, c3, c4, mood, stress, created_at
                                  from public.checkins) x $$,
  $$ values (3) $$, 'every other column still reads as before (trends, request preview)');
select results_eq($$ select jsonb_array_length(public.my_journal() -> 'entries') $$, $$ values (2) $$,
  'my_journal returns the two notes (a check-in without a note is left out)');
select results_eq($$ select e ->> 'note' from jsonb_array_elements(public.my_journal() -> 'entries') e $$,
  $$ values ('a good day'), ('first private note') $$, 'newest first, and only Ana''s own');
select results_eq(
  $$ select array_agg(k order by k) from jsonb_array_elements(public.my_journal() -> 'entries') e,
            jsonb_object_keys(e) k where e ->> 'note' = 'a good day' $$,
  $$ values (array['created_at', 'id', 'note']) $$, 'each entry is the date and the note only');
select results_eq(
  $$ select (public.my_journal() ->> 'unlocked_until')::timestamptz
            = to_timestamp(extract(epoch from now())::bigint) + interval '10 minutes' $$,
  $$ values (true) $$, 'the journal stays open until 10 minutes after the code');
reset role;

-- A code entered 11 minutes ago no longer opens it
select set_config('request.jwt.claims', jsonb_build_object(
  'sub', '11111111-1111-4111-8111-111111111111', 'role', 'authenticated', 'aal', 'aal1',
  'amr', jsonb_build_array(jsonb_build_object('method', 'otp',
    'timestamp', extract(epoch from now() - interval '11 minutes')::bigint)))::text, true);
set local role authenticated;
select throws_ok($$ select public.my_journal() $$, '28000', 'fresh_code_required',
  'a code older than 10 minutes asks for a new one');
reset role;

-- A password sign-in (or none) does not open it, however recent
select set_config('request.jwt.claims', jsonb_build_object(
  'sub', '11111111-1111-4111-8111-111111111111', 'role', 'authenticated', 'aal', 'aal1',
  'amr', jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint)))::text, true);
set local role authenticated;
select throws_ok($$ select public.my_journal() $$, '28000', 'fresh_code_required',
  'a password sign-in does not open the journal');
reset role;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select throws_ok($$ select public.my_journal() $$, '28000', 'fresh_code_required',
  'a session without an amr claim does not open the journal');
reset role;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1","amr":"otp"}';
set local role authenticated;
select throws_ok($$ select public.my_journal() $$, '28000', 'fresh_code_required',
  'an amr claim of the wrong shape is refused, not an error');
reset role;

-- Another student with a fresh code sees only their own note
select set_config('request.jwt.claims', jsonb_build_object(
  'sub', '44444444-4444-4444-8444-444444444444', 'role', 'authenticated', 'aal', 'aal1',
  'amr', jsonb_build_array(jsonb_build_object('method', 'otp', 'timestamp', extract(epoch from now())::bigint)))::text, true);
set local role authenticated;
select results_eq($$ select e ->> 'note' from jsonb_array_elements(public.my_journal() -> 'entries') e $$,
  $$ values ('sam note') $$, 'a student reads only their own notes');
reset role;

-- Staff and anonymous callers cannot use it, and staff still cannot read check-ins at all
select set_config('request.jwt.claims', jsonb_build_object(
  'sub', '55555555-5555-4555-8555-555555555555', 'role', 'authenticated', 'aal', 'aal2',
  'amr', jsonb_build_array(jsonb_build_object('method', 'otp', 'timestamp', extract(epoch from now())::bigint)))::text, true);
set local role authenticated;
select throws_ok($$ select public.my_journal() $$, '42501', null, 'guidance cannot call it');
select is_empty($$ select id from public.checkins $$, 'guidance still sees no check-ins');
reset role;
select set_config('request.jwt.claims', jsonb_build_object(
  'sub', '66666666-6666-4666-8666-666666666666', 'role', 'authenticated', 'aal', 'aal2',
  'amr', jsonb_build_array(jsonb_build_object('method', 'otp', 'timestamp', extract(epoch from now())::bigint)))::text, true);
set local role authenticated;
select throws_ok($$ select public.my_journal() $$, '42501', null, 'admin cannot call it');
reset role;
set local role anon;
select throws_ok($$ select public.my_journal() $$, '42501', null, 'anonymous cannot call it');
reset role;

select * from finish();
rollback;
