-- Phase 11 decision 6 (2.1.3.19; docs/questions.md, 2026-12-05): whether a student still needs a
-- parent's consent once the study ends is the school's answer (due 2026-12-16). This switch holds it:
-- to drop the requirement, add a migration that re-creates parental_consent_required() with
-- `select false`. Tier 2 then needs the student's granted assent only.
-- While it is true (the study), nothing changes: Tier 2 = granted parental consent AND granted
-- assent (D-27). The admin console keeps recording parental consent either way.
create or replace function public.parental_consent_required()
returns boolean language sql stable set search_path = ''
as $$ select true $$;

create or replace function public.student_has_tier2(p_student_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (not public.parental_consent_required()
          or exists (select 1 from public.consent_records c
                     where c.student_id = p_student_id and c.type = 'parental' and c.status = 'granted'))
     and exists (select 1 from public.consent_records c
                 where c.student_id = p_student_id and c.type = 'assent' and c.status = 'granted')
$$;

revoke execute on function public.parental_consent_required() from public, anon;
grant execute on function public.parental_consent_required() to authenticated, service_role;
