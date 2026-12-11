-- The journal (1.3.2.6). Phase 12: check-in notes are read only through my_journal(). Dec 2026
-- (decision 3): the journal asks for its own code (journal_request_code(), then a code entered
-- after it, then journal_unlock()), stays open for journal_unlock_minutes() for the tab that holds
-- the key, and journal_lock() locks it. No time below is written as a number of minutes: every
-- window comes from journal_unlock_minutes().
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

-- Claims for a session whose last sign-in method was used at p_at (Supabase Auth's amr claim).
create function pg_temp.claims(p_sub uuid, p_method text, p_at timestamptz, p_aal text default 'aal1')
returns void language plpgsql as $$
begin
  -- floor(): Supabase Auth writes whole seconds, rounded down
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', p_sub, 'role', 'authenticated', 'aal', p_aal,
    'amr', jsonb_build_array(jsonb_build_object('method', p_method,
                             'timestamp', floor(extract(epoch from p_at))::bigint)))::text, true);
end $$;

-- 1. The note column stays closed to direct reads (Phase 12)
select pg_temp.claims('11111111-1111-4111-8111-111111111111', 'otp', now());
set local role authenticated;
select throws_ok($$ select note from public.checkins $$, '42501', null,
  'the note column cannot be read directly, even by its owner');
select results_eq(
  $$ select count(*)::int from (select id, student_id, c1, c2, c3, c4, mood, stress, created_at
                                  from public.checkins) x $$,
  $$ values (3) $$, 'every other column still reads as before (trends, request preview)');

-- 2. The log-in code does not open the journal (decision 3: always its own code)
select throws_ok($$ select public.my_journal(null) $$, '28000', 'journal_locked',
  'right after log in the journal is locked');
select throws_ok($$ select public.journal_unlock() $$, '28000', 'journal_code_required',
  'the log-in code alone cannot unlock it');
select lives_ok($$ select public.journal_request_code() $$, 'the journal asks for a code');
select throws_ok($$ select public.journal_unlock() $$, '28000', 'journal_code_required',
  'a code entered before the journal asked (the log-in code) does not count');
reset role;

-- 3. A code entered after the request opens it, once, with a key for the tab
select pg_temp.claims('11111111-1111-4111-8111-111111111111', 'otp', now() + interval '2 seconds');
set local role authenticated;
select set_config('test.unlock', public.journal_unlock()::text, true);
select ok(length(current_setting('test.unlock')::jsonb ->> 'key') = 64, 'unlocking returns a 64-character key');
select ok((current_setting('test.unlock')::jsonb ->> 'unlocked_until')::timestamptz = now() + make_interval(mins => public.journal_unlock_minutes()),
  'it stays open for journal_unlock_minutes()');
select throws_ok($$ select public.journal_unlock() $$, '28000', 'journal_code_required',
  'one request opens it once: the same code cannot unlock it again');
select results_eq(
  $$ select e ->> 'note' from jsonb_array_elements(
       public.my_journal(current_setting('test.unlock')::jsonb ->> 'key') -> 'entries') e $$,
  $$ values ('a good day'), ('first private note') $$,
  'the key opens Ana''s two notes, newest first (a check-in without a note is left out)');
select results_eq(
  $$ select array_agg(k order by k) from jsonb_array_elements(
       public.my_journal(current_setting('test.unlock')::jsonb ->> 'key') -> 'entries') e,
       jsonb_object_keys(e) k where e ->> 'note' = 'a good day' $$,
  $$ values (array['created_at', 'id', 'note']) $$, 'each entry is the date and the note only');
select ok((public.my_journal(current_setting('test.unlock')::jsonb ->> 'key') ->> 'unlocked_until')::timestamptz
          = now() + make_interval(mins => public.journal_unlock_minutes()), 'my_journal reports when it locks');
select throws_ok($$ select public.my_journal('not-the-key') $$, '28000', 'journal_locked',
  'another tab, without the key, stays locked');
select throws_ok($$ select public.my_journal(null) $$, '28000', 'journal_locked',
  'no key, no notes');
select throws_ok($$ select key_hash from public.journal_unlocks $$, '42501', null,
  'students cannot read the lock table');
select throws_ok($$ update public.journal_unlocks set unlocked_at = now() $$, '42501', null,
  'students cannot change the lock table');
reset role;
select ok((select key_hash from public.journal_unlocks
            where student_id = '11111111-1111-4111-8111-111111111111')
          = encode(sha256(convert_to(current_setting('test.unlock')::jsonb ->> 'key', 'UTF8')), 'hex'),
  'the database keeps only the key''s SHA-256');

-- 4. The window ends it
update public.journal_unlocks set unlocked_at = now() - make_interval(mins => public.journal_unlock_minutes()) - interval '1 second'
 where student_id = '11111111-1111-4111-8111-111111111111';
set local role authenticated;
select throws_ok(format('select public.my_journal(%L)', current_setting('test.unlock')::jsonb ->> 'key'),
  '28000', 'journal_locked', 'after journal_unlock_minutes() the key no longer opens it');
reset role;

-- 5. A request older than the window no longer counts
update public.journal_unlocks set requested_at = now() - make_interval(mins => public.journal_unlock_minutes()) - interval '1 second'
 where student_id = '11111111-1111-4111-8111-111111111111';
set local role authenticated;
select throws_ok($$ select public.journal_unlock() $$, '28000', 'journal_code_required',
  'a request older than the window cannot be answered');

-- 6. A newer unlock replaces the key; logging out locks it
select public.journal_request_code();
reset role;
select pg_temp.claims('11111111-1111-4111-8111-111111111111', 'otp', now() + interval '3 seconds');
set local role authenticated;
select set_config('test.unlock2', public.journal_unlock()::text, true);
select throws_ok(format('select public.my_journal(%L)', current_setting('test.unlock')::jsonb ->> 'key'),
  '28000', 'journal_locked', 'the older tab''s key stops working');
select lives_ok(format('select public.my_journal(%L)', current_setting('test.unlock2')::jsonb ->> 'key'),
  'the newest key opens it');
select lives_ok($$ select public.journal_lock() $$, 'logging out locks the journal');
select throws_ok(format('select public.my_journal(%L)', current_setting('test.unlock2')::jsonb ->> 'key'),
  '28000', 'journal_locked', 'after journal_lock() the key no longer opens it');
reset role;

-- 7. Only an email code counts
select pg_temp.claims('11111111-1111-4111-8111-111111111111', 'password', now() + interval '4 seconds');
set local role authenticated;
select public.journal_request_code();
select throws_ok($$ select public.journal_unlock() $$, '28000', 'journal_code_required',
  'a password sign-in does not unlock it');
reset role;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select throws_ok($$ select public.journal_unlock() $$, '28000', 'journal_code_required',
  'a session without an amr claim does not unlock it');
reset role;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1","amr":"otp"}';
set local role authenticated;
select throws_ok($$ select public.journal_unlock() $$, '28000', 'journal_code_required',
  'an amr claim of the wrong shape is refused, not an error');
reset role;

-- 8. Another student reads only their own notes, and a key works only for its owner
select pg_temp.claims('44444444-4444-4444-8444-444444444444', 'otp', now());
set local role authenticated;
select public.journal_request_code();
reset role;
select pg_temp.claims('44444444-4444-4444-8444-444444444444', 'otp', now() + interval '2 seconds');
set local role authenticated;
select set_config('test.sam', public.journal_unlock()::text, true);
select results_eq(
  $$ select e ->> 'note' from jsonb_array_elements(
       public.my_journal(current_setting('test.sam')::jsonb ->> 'key') -> 'entries') e $$,
  $$ values ('sam note') $$, 'a student reads only their own notes');
reset role;
select pg_temp.claims('11111111-1111-4111-8111-111111111111', 'otp', now() + interval '2 seconds');
set local role authenticated;
select throws_ok(format('select public.my_journal(%L)', current_setting('test.sam')::jsonb ->> 'key'),
  '28000', 'journal_locked', 'Sam''s key does not open Ana''s journal');
reset role;

-- 9. Staff and anonymous callers cannot use any of it, and staff still see no check-ins
select pg_temp.claims('55555555-5555-4555-8555-555555555555', 'otp', now(), 'aal2');
set local role authenticated;
select throws_ok($$ select public.my_journal(null) $$, '42501', null, 'guidance cannot read a journal');
select throws_ok($$ select public.journal_request_code() $$, '42501', null, 'guidance cannot ask for a journal code');
select throws_ok($$ select public.journal_unlock() $$, '42501', null, 'guidance cannot unlock a journal');
select throws_ok($$ select public.journal_lock() $$, '42501', null, 'guidance cannot lock a journal');
select throws_ok($$ select student_id from public.journal_unlocks $$, '42501', null,
  'guidance cannot see who opened a journal (hard rule 1)');
select is_empty($$ select id from public.checkins $$, 'guidance still sees no check-ins');
reset role;
select pg_temp.claims('66666666-6666-4666-8666-666666666666', 'otp', now(), 'aal2');
set local role authenticated;
select throws_ok($$ select public.my_journal(null) $$, '42501', null, 'admin cannot read a journal');
select throws_ok($$ select student_id from public.journal_unlocks $$, '42501', null,
  'admin cannot see who opened a journal');
reset role;
set local role anon;
select throws_ok($$ select public.my_journal(null) $$, '42501', null, 'anonymous cannot call it');
select throws_ok($$ select public.journal_unlock_minutes() $$, '42501', null,
  'anonymous cannot read the window either');
reset role;

select * from finish();
rollback;
