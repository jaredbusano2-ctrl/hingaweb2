-- Dec 2026 · decision 4 (docs/questions.md, 2026-12-12): each request's timeline shows what a status
-- change or a referral changed to. The audit trail gains one column, new_value, limited to fixed
-- values: the four workflow states and the four referral targets, under the ids already stored in
-- support_requests.referred_to (Phase 14; the user chose to keep them). Never free text, never a
-- note, never an office tag. The trail stays append-only (INSERT and SELECT only).

-- 1. The new column. Rows written before this migration keep it empty.
alter table public.staff_access_audit
  add column new_value varchar(22),
  add constraint staff_access_audit_new_value_check check (
    new_value is null
    or (action = 'state_change' and new_value in ('pending', 'reviewed', 'referred', 'resolved'))
    or (action = 'referral'
        and new_value in ('guidance_office', 'ipbm', 'external_professionals', 'hotline')));
comment on column public.staff_access_audit.new_value is
  'Dec 2026 (decision 4). What the change was to: the new workflow state (state_change) or the referral target (referral). Fixed values only; empty for every other action.';

-- 2. The database fills it: the Phase 14 audit trigger, now with the value.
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
    if new.status = 'referred' then
      insert into public.staff_access_audit (actor_id, request_id, action, new_value)
      values (v_actor, new.id, 'referral', new.referred_to);
    else
      insert into public.staff_access_audit (actor_id, request_id, action, new_value)
      values (v_actor, new.id, 'state_change', new.status);
    end if;
  elsif new.referred_to is distinct from old.referred_to then
    insert into public.staff_access_audit (actor_id, request_id, action, new_value)
    values (v_actor, new.id, 'referral', new.referred_to);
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

-- No grant or policy changes: staff already read the whole table (staff_access_audit_select_staff),
-- and the client's INSERT grant leaves new_value out, so only this trigger writes it.
