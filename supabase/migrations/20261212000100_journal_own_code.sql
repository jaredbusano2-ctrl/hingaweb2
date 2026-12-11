-- Dec 2026 · decision 3 (docs/questions.md, 2026-12-12): the journal asks for its own code, even
-- right after log in. It locks when the tab closes or the student logs out, and its unlock window
-- is set in one place, journal_unlock_minutes(). This replaces Phase 12's my_journal(), which any
-- recent code opened, the log-in code included.
--
--   1. journal_request_code()  The journal screen records that it asked, then has Supabase Auth
--                              email a code.
--   2. (verifyOtp)             The student enters that code. The new session's amr claim says when.
--   3. journal_unlock()        Only a code entered AFTER step 1 opens the journal, so the log-in
--                              code never does, and each request opens it once. Returns a random
--                              key that the browser keeps in the tab's memory only: closing or
--                              reloading the tab forgets it. The database keeps only its SHA-256.
--   4. my_journal(p_key)       The notes, while the key is the current one and inside the window.
--   5. journal_lock()          Logging out locks it at once.

-- The unlock window, in minutes: the one place it is set. The journal screen reads it for its text.
create function public.journal_unlock_minutes()
returns integer language sql immutable set search_path = ''
as $$ select 10 $$;

-- One row per student. Holds no note text. RLS on and no policies: only the functions below read or
-- write it, and no staff account can (hard rule 1).
create table public.journal_unlocks (
  student_id   uuid primary key references public.students (id) on delete cascade,
  requested_at timestamptz,
  key_hash     text check (key_hash is null or key_hash ~ '^[0-9a-f]{64}$'),
  unlocked_at  timestamptz,
  constraint journal_unlocks_key_pair check ((key_hash is null) = (unlocked_at is null))
);
alter table public.journal_unlocks enable row level security;
revoke all on public.journal_unlocks from public, anon, authenticated;
comment on table public.journal_unlocks is
  'Dec 2026 (decision 3). Journal lock state: when the journal last asked for a code, and the SHA-256 of the open tab''s key. No note text. No policies: only journal_request_code(), journal_unlock(), my_journal() and journal_lock() use it.';

-- 1. The journal asks for a code.
create function public.journal_request_code()
returns void language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public.is_student() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  insert into public.journal_unlocks (student_id, requested_at)
  values (v_uid, now())
  on conflict (student_id) do update set requested_at = excluded.requested_at;
end $$;

-- 3. A code entered after the request opens the journal. The amr time is in whole seconds, so the
--    test is strict: the code must have been entered in a later second than the request.
create function public.journal_unlock()
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_amr jsonb := auth.jwt() -> 'amr';
  v_window interval := make_interval(mins => public.journal_unlock_minutes());
  v_code_at timestamptz;
  v_requested_at timestamptz;
  v_key text;
begin
  if v_uid is null or not public.is_student() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if jsonb_typeof(v_amr) = 'array' then
    select max(to_timestamp((m ->> 'timestamp')::double precision)) into v_code_at
      from jsonb_array_elements(v_amr) m
     where jsonb_typeof(m) = 'object' and m ->> 'method' = 'otp'
       and jsonb_typeof(m -> 'timestamp') = 'number';
  end if;
  select u.requested_at into v_requested_at
    from public.journal_unlocks u where u.student_id = v_uid for update;
  if v_requested_at is null or v_requested_at < now() - v_window
     or v_code_at is null or v_code_at <= v_requested_at then
    raise exception 'journal_code_required' using errcode = '28000';
  end if;
  v_key := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  update public.journal_unlocks
     set requested_at = null,
         key_hash = encode(sha256(convert_to(v_key, 'UTF8')), 'hex'),
         unlocked_at = now()
   where student_id = v_uid;
  return jsonb_build_object('key', v_key, 'unlocked_until', now() + v_window);
end $$;

-- 4. The notes, newest first, for the tab that holds the current key.
drop function public.my_journal();
create function public.my_journal(p_key text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_window interval := make_interval(mins => public.journal_unlock_minutes());
  v_unlocked_at timestamptz;
begin
  if v_uid is null or not public.is_student() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select u.unlocked_at into v_unlocked_at
    from public.journal_unlocks u
   where u.student_id = v_uid
     and u.key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex')
     and u.unlocked_at > now() - v_window;
  if v_unlocked_at is null then
    raise exception 'journal_locked' using errcode = '28000';
  end if;
  return jsonb_build_object(
    'unlocked_until', v_unlocked_at + v_window,
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'created_at', c.created_at, 'note', c.note)
                       order by c.created_at desc, c.id desc)
        from public.checkins c
       where c.student_id = v_uid and c.note is not null and btrim(c.note) <> ''), '[]'::jsonb));
end $$;

-- 5. Logging out locks it.
create function public.journal_lock()
returns void language plpgsql volatile security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.is_student() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.journal_unlocks
     set requested_at = null, key_hash = null, unlocked_at = null
   where student_id = (select auth.uid());
end $$;

revoke execute on function public.journal_unlock_minutes() from public, anon;
revoke execute on function public.journal_request_code() from public, anon;
revoke execute on function public.journal_unlock() from public, anon;
revoke execute on function public.my_journal(text) from public, anon;
revoke execute on function public.journal_lock() from public, anon;
grant execute on function public.journal_unlock_minutes() to authenticated;
grant execute on function public.journal_request_code() to authenticated;
grant execute on function public.journal_unlock() to authenticated;
grant execute on function public.my_journal(text) to authenticated;
grant execute on function public.journal_lock() to authenticated;
