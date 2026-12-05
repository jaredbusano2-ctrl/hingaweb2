-- Phase 13 (docs/questions.md, 2026-12-06): the check-in follows the Rizalian Wellness Check
-- (2.1.3.11). A student who is doing well answers the opening question only, so a check-in row now
-- holds either mood only, or mood + stress + c1..c4 (Phase 11 decision 1). Mood is always asked.
alter table public.checkins
  alter column c1 drop not null,
  alter column c2 drop not null,
  alter column c3 drop not null,
  alter column c4 drop not null,
  alter column mood set not null,
  add constraint checkins_mood_only_or_complete check (
    (c1 is null and c2 is null and c3 is null and c4 is null and stress is null)
    or (c1 is not null and c2 is not null and c3 is not null and c4 is not null and stress is not null));
comment on column public.checkins.mood is
  'Always asked first. 4-5 = doing well: the row holds mood only and nothing is scored (Phase 13).';

-- Tables 13 and 14: every crisis item names its protocol step, and every event carries it
-- (tg_crisis_events_fill copies it from the item).
alter table public.crisis_items
  alter column protocol_ref set not null,
  add constraint crisis_items_protocol_ref_check check (char_length(btrim(protocol_ref)) >= 2);
alter table public.crisis_events alter column protocol_ref set not null;

-- A "doing well" check-in has no ratings, so a request sent after it goes to For Review with no
-- score, like a request with no check-in (submit-support-request decides; this refuses otherwise).
create or replace function public.create_support_request(
  p_student_id   uuid,
  p_checkin_id   uuid,
  p_note         text,
  p_concern_type text,
  p_score        numeric,
  p_band         text,
  p_guardrails   jsonb)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  s public.students;
  c public.checkins;
  v_latest uuid;
  v_request_id uuid;
  v_created_at timestamptz;
begin
  select * into s from public.students where id = p_student_id;
  if not found then
    raise exception 'unknown_student' using errcode = 'P0002';
  end if;
  if not public.student_has_tier2(p_student_id) then
    raise exception 'consent_required' using errcode = '42501';
  end if;
  select k.id into v_latest from public.checkins k
    where k.student_id = p_student_id order by k.created_at desc limit 1;
  if v_latest is distinct from p_checkin_id then
    raise exception 'stale_checkin' using errcode = '40001';
  end if;
  if p_checkin_id is not null then
    select * into c from public.checkins where id = p_checkin_id;
  end if;
  if c.c1 is null and (p_band <> 'FR' or p_score is not null) then
    raise exception 'no_checkin_requires_fr' using errcode = '23514';
  end if;

  insert into public.support_requests (student_id, disclosed, note, concern_type)
  values (
    p_student_id,
    jsonb_build_object(
      'full_name', s.full_name, 'grade_level', s.grade_level,
      'section', s.section, 'class_adviser', s.class_adviser,
      'c1', c.c1, 'c2', c.c2, 'c3', c.c3, 'c4', c.c4),
    nullif(p_note, ''),
    p_concern_type)
  returning id, created_at into v_request_id, v_created_at;

  insert into public.triage_decisions (request_id, score, band, guardrails)
  values (v_request_id, p_score, p_band, coalesce(p_guardrails, '{}'::jsonb));

  return jsonb_build_object('request_id', v_request_id, 'created_at', v_created_at);
end $$;
