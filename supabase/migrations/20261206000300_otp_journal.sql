-- Phase 12 (docs/questions.md, 2026-12-06): the journal (1.3.2.6). Students sign in with a 6-digit
-- email code (supabase/config.toml), and a check-in note can be read back only through
-- my_journal(), within 10 minutes of entering a code.
--
-- 1. Students keep reading their own check-ins (trends, the request preview, the Edge Functions),
--    but no longer the note column. Every one of those readers already names its columns.
revoke select on public.checkins from authenticated;
grant select (id, student_id, c1, c2, c3, c4, mood, stress, created_at)
  on public.checkins to authenticated;
comment on column public.checkins.note is
  'Private note. Students read it only through my_journal() (Phase 12), never directly.';

-- 2. my_journal(): the signed-in student's own notes, newest first. The JWT's amr claim lists each
--    way the session was signed in, with the time it was used (Supabase Auth: method "otp" for an
--    email code). The notes come back only if a code was entered in the last 10 minutes; otherwise
--    fresh_code_required (28000), and the journal screen asks for a new code.
create or replace function public.my_journal()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_amr jsonb := auth.jwt() -> 'amr';
  v_code_at timestamptz;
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
  if v_code_at is null or v_code_at < now() - interval '10 minutes' then
    raise exception 'fresh_code_required' using errcode = '28000';
  end if;
  return jsonb_build_object(
    'unlocked_until', v_code_at + interval '10 minutes',
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'created_at', c.created_at, 'note', c.note)
                       order by c.created_at desc, c.id desc)
        from public.checkins c
       where c.student_id = v_uid and c.note is not null and btrim(c.note) <> ''), '[]'::jsonb));
end $$;
revoke execute on function public.my_journal() from public, anon;
grant execute on function public.my_journal() to authenticated;
