-- Phase 15 (docs/questions.md, 2026-12-06): the schema and the December 4 data dictionary agree.
-- 1. Notes are at most 1000 characters, as in the data dictionary (VARCHAR(1000)); the user chose
--    the manuscript's value. Both notes, the check-in's and the support request's.
-- 2. Table comments use the December 4 numbers (the October 10 numbers plus 2: Table 8 is now
--    Table 10, Table 20 is now Table 22). Earlier migrations keep their old numbers as history.
-- Decided elsewhere and not changed here: mood and stress (Phase 13), protocol_ref (Phase 13),
-- resources.url (drafts may lack a link; publishing needs one), audit actions (Phase 11 decision 5).

alter table public.checkins drop constraint checkins_note_check;
alter table public.checkins
  add constraint checkins_note_check check (note is null or char_length(note) <= 1000);
alter table public.support_requests drop constraint support_requests_note_check;
alter table public.support_requests
  add constraint support_requests_note_check check (note is null or char_length(note) <= 1000);

comment on table public.checkins is
  'Table 10. Owner-only RLS. Never readable by staff. No derived-score column (2.1.6.2.1). Note at most 1000 characters.';
comment on table public.support_requests is
  'Table 11. Voluntary disclosure. Identity reaches staff only on submission. Note at most 1000 characters.';
comment on table public.triage_decisions is
  'Table 12. band carries no colour token; crisis is not a band (2.1.6.2.6). guardrails holds fired floors and the rule set used (N-06).';
comment on table public.crisis_events is
  'Table 13. DUAL POLICY. Student INSERT: self only, explicit item only. Guidance READ: the sole automatic crossing.';
comment on table public.crisis_items is
  'Table 14. Configuration entity, co-designed item set. Holds no student data.';
comment on table public.office_tags is
  'Table 15. The office''s own status tag. Staff-write only, never computed, suggested, or read by any algorithm.';
comment on table public.consent_records is 'Table 16. Gates Tier 2 access.';
comment on table public.staff_accounts is
  'Table 17. Authentication strength is configured in Supabase Auth (2.1.6.2.9).';
-- Table 18 (resources) is commented in 20261206000400_resource_approval.sql.
comment on table public.staff_access_audit is
  'Table 19. Append-only: INSERT and SELECT policies only, no UPDATE or DELETE for any role.';
comment on table public.students is
  'Table 20. Identity source is Supabase Auth. RLS: owner and administrator; no guidance role.';
comment on table public.prompt_events is
  'Table 21. Owner-only RLS. Never surfaced to staff, in aggregate or anonymized form.';
comment on table public.resource_views is 'Table 22. Owner-only RLS.';
