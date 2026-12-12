-- Dec 2026 · Field sizes (decisions of 12 December, migration 20261212000400): resources.url is
-- VARCHAR(500), a protocol step holds up to 500 characters, a support request's copy is at most 2 KB,
-- and the student profile has a byte limit so that a crisis event is never refused (2.1.6.4.7).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- 1. The rules, exactly
select col_type_is('public', 'resources', 'url', 'character varying(500)',
  'resources.url is VARCHAR(500) (Table 18)');
select is(
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.crisis_items'::regclass and conname = 'crisis_items_protocol_ref_max'),
  'CHECK ((char_length(protocol_ref) <= 500))',
  'crisis_items.protocol_ref holds at most 500 characters (Table 14)');
select is(
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.crisis_events'::regclass and conname = 'crisis_events_protocol_ref_max'),
  'CHECK ((char_length(protocol_ref) <= 500))',
  'crisis_events.protocol_ref holds at most 500 characters (Table 13)');
select is(
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.support_requests'::regclass
      and conname = 'support_requests_disclosed_max_2kb'),
  'CHECK ((octet_length((disclosed)::text) <= 2048))',
  'support_requests.disclosed is at most 2 KB as text (Table 11)');
select is(
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.students'::regclass and conname = 'students_full_name_bytes'),
  'CHECK (((octet_length((to_jsonb(full_name))::text) - 2) <= 360))',
  'full_name takes at most 360 bytes as written in the disclosed copies (Table 20)');
select is(
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.students'::regclass and conname = 'students_section_bytes'),
  'CHECK (((octet_length((to_jsonb(section))::text) - 2) <= 180))',
  'section takes at most 180 bytes as written in the disclosed copies');
select is(
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.students'::regclass and conname = 'students_class_adviser_bytes'),
  'CHECK (((octet_length((to_jsonb(class_adviser))::text) - 2) <= 360))',
  'class_adviser takes at most 360 bytes as written in the disclosed copies');
select is(
  (select count(*)::int from pg_constraint
    where conrelid = 'public.crisis_events'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%disclosed%'),
  0,
  'no check limits crisis_events.disclosed: a crisis event is never refused (2.1.6.4.7)');

-- 2. A link of 500 characters is the longest
select lives_ok(
  $$ update public.resources set url = 'https://example.org/' || repeat('a', 480)
      where id = 'bbbbbbb1-0000-4000-8000-000000000005' $$,
  'a 500-character link is accepted');
select throws_ok(
  $$ update public.resources set url = 'https://example.org/' || repeat('a', 481)
      where id = 'bbbbbbb1-0000-4000-8000-000000000005' $$,
  '22001', 'value too long for type character varying(500)',
  'a 501-character link is refused');

-- 3. A protocol step of 500 characters is the longest
select lives_ok(
  $$ insert into public.crisis_items (id, label, protocol_ref, set_version)
     values ('aaaaaaa1-0000-4000-8000-0000000000f1', 'Longest step item', repeat('s', 500), 'v-test') $$,
  'an item with a 500-character protocol step is accepted');
select throws_ok(
  $$ insert into public.crisis_items (label, protocol_ref, set_version)
     values ('Too long a step', repeat('s', 501), 'v-test') $$,
  '23514',
  'new row for relation "crisis_items" violates check constraint "crisis_items_protocol_ref_max"',
  'an item with a 501-character protocol step is refused');

-- 4. The largest profile the database accepts: 120, 60 and 120 three-byte characters, which take
--    360, 180 and 360 bytes. It still produces a crisis event, with the longest protocol step.
create function pg_temp.sign_up(p_id uuid, p_email text, p_full_name text, p_section text,
                                p_adviser text)
returns void language sql as $$
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, confirmation_token, email_change,
                          email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
          '{"provider":"email","providers":["email"]}',
          jsonb_build_object('account_type', 'student', 'full_name', p_full_name, 'grade_level', 12,
                             'section', p_section, 'class_adviser', p_adviser),
          now(), now(), '', '', '', '');
$$;

select lives_ok(
  $$ select pg_temp.sign_up('f0000000-0000-4000-8000-000000000001', 'largest@example.test',
       repeat(chr(28450), 120), repeat(chr(28450), 60), repeat(chr(28450), 120)) $$,
  'a sign-up with the largest accepted profile (360, 180 and 360 bytes) is accepted');

set local request.jwt.claims = '{"sub":"f0000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select lives_ok(
  $$ insert into public.crisis_events (student_id, trigger_item_id)
     values ('f0000000-0000-4000-8000-000000000001', 'aaaaaaa1-0000-4000-8000-0000000000f1') $$,
  'the largest accepted profile still produces a crisis event (2.1.6.4.7)');
reset role;
select results_eq(
  $$ select octet_length(disclosed::text), char_length(protocol_ref) from public.crisis_events
      where student_id = 'f0000000-0000-4000-8000-000000000001' $$,
  $$ values (972, 500) $$,
  'its crisis copy is 972 bytes, under 1 KB, and it carries the whole 500-character step');

insert into public.consent_records (student_id, type, instrument_version) values
  ('f0000000-0000-4000-8000-000000000001', 'parental', 'parental-v1'),
  ('f0000000-0000-4000-8000-000000000001', 'assent', 'assent-en-v1');
set local role service_role;
select lives_ok(
  $$ select public.create_support_request('f0000000-0000-4000-8000-000000000001',
       null, null, 'academic', null, 'FR', '{}') $$,
  'the largest accepted profile can send a request (no check-in, so c1-c4 are null)');
reset role;
select is(
  (select octet_length(disclosed::text) from public.support_requests
    where student_id = 'f0000000-0000-4000-8000-000000000001'),
  1020,
  'its support copy is 1,020 bytes, under 2 KB');

-- 5. Hidden characters count as their escapes (6 bytes each), so they cannot stretch a copy
select lives_ok(
  $$ select pg_temp.sign_up('f0000000-0000-4000-8000-000000000002', 'hidden.ok@example.test',
       'Ana' || repeat(chr(1), 59), 'A', 'Adviser') $$,
  'a name with 59 hidden characters (3 + 354 = 357 bytes in the copies) is accepted');
select is(
  (select octet_length(to_jsonb(full_name)::text) - 2 from public.students
    where id = 'f0000000-0000-4000-8000-000000000002'),
  357,
  'the name takes 357 bytes in the copies, though it is only 62 bytes stored');

-- 6. A profile over a limit is refused at sign-up, whatever makes it large
select throws_ok(
  $$ select pg_temp.sign_up('f0000000-0000-4000-8000-000000000003', 'hidden.over@example.test',
       'Ana' || repeat(chr(1), 60), 'A', 'Adviser') $$,
  '23514', 'new row for relation "students" violates check constraint "students_full_name_bytes"',
  'one hidden character more (363 bytes) is refused');
select throws_ok(
  $$ select pg_temp.sign_up('f0000000-0000-4000-8000-000000000004', 'emoji.name@example.test',
       repeat(chr(128512), 91), 'A', 'Adviser') $$,
  '23514', 'new row for relation "students" violates check constraint "students_full_name_bytes"',
  'a name of 91 four-byte characters (364 bytes) is refused, though it has only 91 characters');
select throws_ok(
  $$ select pg_temp.sign_up('f0000000-0000-4000-8000-000000000005', 'emoji.section@example.test',
       'Ana Reyes', repeat(chr(128512), 46), 'Adviser') $$,
  '23514', 'new row for relation "students" violates check constraint "students_section_bytes"',
  'a section of 46 four-byte characters (184 bytes) is refused');
select throws_ok(
  $$ select pg_temp.sign_up('f0000000-0000-4000-8000-000000000006', 'hidden.adviser@example.test',
       'Ana Reyes', 'A', 'Ana' || repeat(chr(1), 60)) $$,
  '23514', 'new row for relation "students" violates check constraint "students_class_adviser_bytes"',
  'an adviser name with 60 hidden characters (363 bytes) is refused');

-- 7. A support request's copy: 2,048 bytes is the most
select lives_ok(
  $$ insert into public.support_requests (student_id, disclosed, concern_type)
     values ('11111111-1111-4111-8111-111111111111', jsonb_build_object('x', repeat('a', 2039)),
             'family') $$,
  'a 2,048-byte disclosed copy is accepted');
select throws_ok(
  $$ insert into public.support_requests (student_id, disclosed, concern_type)
     values ('11111111-1111-4111-8111-111111111111', jsonb_build_object('x', repeat('a', 2040)),
             'family') $$,
  '23514',
  'new row for relation "support_requests" violates check constraint "support_requests_disclosed_max_2kb"',
  'a 2,049-byte copy is refused');

select * from finish();
rollback;
