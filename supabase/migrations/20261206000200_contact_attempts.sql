-- Phase 14 (docs/questions.md, 2026-12-06): contact attempts and the open-door message
-- (1.3.2.5, 2.1.3.14), and the referral target (Phase 11 decision 2).
--
-- 1. support_requests gains:
--    contact_attempts  how many times the office tried to reach the student (0 to 3). Only
--                      record_contact_attempt() changes it, one at a time, and each is audited.
--    referred_to       where the student was referred: one of the four fixed targets of manuscript
--                      section 1.4 (src/content/directory.js). Never free text (KII Round 3: no
--                      counseling notes in the database).
alter table public.support_requests
  add column contact_attempts smallint not null default 0
    constraint support_requests_contact_attempts_check check (contact_attempts between 0 and 3),
  add column referred_to text
    constraint support_requests_referred_to_check
    check (referred_to in ('guidance_office', 'ipbm', 'external_professionals', 'hotline'));
comment on column public.support_requests.contact_attempts is
  'Phase 14: office attempts to reach the student, 0-3. At 3 the student sees the open-door message.';
comment on column public.support_requests.referred_to is
  'Phase 11 decision 2: the referral target, one of four fixed values. No referral notes.';

-- 2. The audit trail gains one action, contact_attempt (a request action).
alter table public.staff_access_audit
  drop constraint staff_access_audit_action_check,
  add constraint staff_access_audit_action_check check (action in (
    'view_request', 'state_change', 'referral', 'tag', 'follow_up', 'contact_attempt',
    'view_crisis', 'crisis_acknowledged', 'crisis_resolved')),
  drop constraint staff_access_audit_target_matches_action,
  add constraint staff_access_audit_target_matches_action check (
    (action in ('view_request', 'state_change', 'referral', 'tag', 'follow_up', 'contact_attempt')
       and request_id is not null and crisis_event_id is null)
    or
    (action in ('view_crisis', 'crisis_acknowledged', 'crisis_resolved')
       and crisis_event_id is not null and request_id is null));

-- 3. Guard: after creation only status, follow_up_at, referred_to and contact_attempts may change.
--    contact_attempts only goes up, by exactly one. Marking a request as referred names the target.
create or replace function public.tg_support_requests_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.id <> old.id or new.student_id <> old.student_id or new.disclosed <> old.disclosed
     or new.note is distinct from old.note or new.concern_type <> old.concern_type
     or new.created_at <> old.created_at then
    raise exception 'support_requests: only status, follow_up_at, referred_to and contact_attempts can change'
      using errcode = '42501';
  end if;
  if new.contact_attempts <> old.contact_attempts
     and new.contact_attempts <> old.contact_attempts + 1 then
    raise exception 'support_requests: contact attempts go up one at a time' using errcode = '23514';
  end if;
  if new.status = 'referred' and old.status <> 'referred' and new.referred_to is null then
    raise exception 'support_requests: a referral names its target' using errcode = '23514';
  end if;
  return new;
end $$;

-- 4. Audit: each change writes one row, by the database itself. A new referral target on a request
--    that is already referred is a referral action too.
create or replace function public.tg_support_requests_audit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null then
    raise exception 'support_requests: updates need a signed-in staff member' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    insert into public.staff_access_audit (actor_id, request_id, action)
    values (v_actor, new.id, case when new.status = 'referred' then 'referral' else 'state_change' end);
  elsif new.referred_to is distinct from old.referred_to then
    insert into public.staff_access_audit (actor_id, request_id, action)
    values (v_actor, new.id, 'referral');
  end if;
  if new.follow_up_at is distinct from old.follow_up_at then
    insert into public.staff_access_audit (actor_id, request_id, action)
    values (v_actor, new.id, 'follow_up');
  end if;
  if new.contact_attempts <> old.contact_attempts then
    insert into public.staff_access_audit (actor_id, request_id, action)
    values (v_actor, new.id, 'contact_attempt');
  end if;
  return null;
end $$;

-- 5. Column privileges: guidance reads both new columns and may set referred_to with the status.
--    contact_attempts has no UPDATE grant: only record_contact_attempt() changes it.
grant select (contact_attempts, referred_to) on public.support_requests to authenticated;
grant update (referred_to) on public.support_requests to authenticated;

-- 6. record_contact_attempt(): guidance only, open requests only, at most three. Returns the new count.
create or replace function public.record_contact_attempt(p_request_id uuid)
returns smallint language plpgsql volatile security definer set search_path = ''
as $$
declare
  r public.support_requests;
  v_count smallint;
begin
  if not public.is_guidance() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into r from public.support_requests where id = p_request_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if r.status = 'resolved' then
    raise exception 'request_closed' using errcode = '23514';
  end if;
  if r.contact_attempts >= 3 then
    raise exception 'contact_attempts_max' using errcode = '23514';
  end if;
  update public.support_requests set contact_attempts = contact_attempts + 1
    where id = p_request_id returning contact_attempts into v_count;
  return v_count;
end $$;
revoke execute on function public.record_contact_attempt(uuid) from public, anon;
grant execute on function public.record_contact_attempt(uuid) to authenticated, service_role;

-- 7. The queue: the attempt count and the referral target (new columns go last), and a contact
--    attempt now counts as office action, so it clears "follow-up overdue" and counts as first
--    contact (an attempt to reach the student is the office making contact).
create or replace view public.support_queue with (security_invoker = true) as
select
  r.id,
  r.created_at,
  r.status,
  r.concern_type,
  r.follow_up_at,
  r.disclosed ->> 'full_name'                  as full_name,
  (r.disclosed ->> 'grade_level')::smallint    as grade_level,
  r.disclosed ->> 'section'                    as section,
  r.disclosed ->> 'class_adviser'              as class_adviser,
  t.band,
  exists (
    select 1 from public.support_requests o
    where o.student_id = r.student_id and o.id <> r.id
      and o.status in ('pending', 'reviewed', 'referred')
  ) as has_other_open_request,
  (select min(a.created_at) from public.staff_access_audit a
    where a.request_id = r.id
      and a.action in ('state_change', 'referral', 'contact_attempt')) as first_contact_at,
  (
    r.follow_up_at is not null
    and r.follow_up_at < now()
    and not exists (
      select 1 from public.staff_access_audit a
      where a.request_id = r.id
        and a.action in ('state_change', 'referral', 'contact_attempt')
        and a.created_at > coalesce(
          (select max(f.created_at) from public.staff_access_audit f
            where f.request_id = r.id and f.action = 'follow_up'),
          r.created_at)
    )
  ) as is_overdue,
  r.contact_attempts,
  r.referred_to
from public.support_requests r
left join public.triage_decisions t on t.request_id = r.id;

-- 8. Opening a request returns the attempt count and the referral target too.
create or replace function public.open_support_request(p_request_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  r public.support_requests;
  t public.triage_decisions;
  v_viewed_at timestamptz;
  v_tag jsonb;
begin
  if not public.is_guidance() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into r from public.support_requests where id = p_request_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.staff_access_audit (actor_id, request_id, action)
  values ((select auth.uid()), r.id, 'view_request')
  returning created_at into v_viewed_at;

  select * into t from public.triage_decisions where request_id = r.id;
  select jsonb_build_object('tag', o.tag, 'assigned_at', o.assigned_at, 'assigned_by', sa.display_name)
    into v_tag
    from public.office_tags o join public.staff_accounts sa on sa.id = o.assigned_by
    where o.request_id = r.id order by o.assigned_at desc limit 1;

  return jsonb_build_object(
    'id', r.id, 'created_at', r.created_at, 'status', r.status,
    'concern_type', r.concern_type, 'follow_up_at', r.follow_up_at,
    'note', r.note, 'disclosed', r.disclosed,
    'triage', case when t.id is null then null else jsonb_build_object(
      'score', t.score, 'band', t.band, 'guardrails', t.guardrails, 'computed_at', t.computed_at) end,
    'office_tag', v_tag,
    'has_other_open_request', exists (
      select 1 from public.support_requests o
      where o.student_id = r.student_id and o.id <> r.id
        and o.status in ('pending', 'reviewed', 'referred')),
    'viewed_at', v_viewed_at,
    'contact_attempts', r.contact_attempts,
    'referred_to', r.referred_to);
end $$;

-- 9. The student's own requests: a fourth stage, open_door, once the office has tried three times
--    and the request is still open. The attempt count itself is not returned, only the stage.
create or replace function public.my_support_requests()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public.is_student() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', r.id,
             'created_at', r.created_at,
             'stage', case
               when r.status = 'resolved' then 'closed'
               when r.contact_attempts >= 3 then 'open_door'
               when r.status <> 'pending' or a.first_at is not null then 'seen'
               else 'sent' end,
             'seen_at', a.first_at,
             'closed_at', case when r.status = 'resolved' then a.last_change_at end)
           order by r.created_at desc, r.id desc)
    from (select s.id, s.status, s.contact_attempts, s.created_at from public.support_requests s
          where s.student_id = v_uid order by s.created_at desc, s.id desc limit 5) r
    left join lateral (
      select min(x.created_at) as first_at,
             max(x.created_at) filter (where x.action in ('state_change', 'referral')) as last_change_at
      from public.staff_access_audit x where x.request_id = r.id) a on true
  ), '[]'::jsonb);
end $$;
