-- Dec 2026 · Field sizes (decisions of 12 December). The data dictionary's limits the app did not
-- have yet (Tables 11, 13, 14 and 18), and a byte limit on the student profile (Table 20) so that a
-- crisis event is never refused.

-- 1. Table 18: resources.url is VARCHAR(500). Only its two checks use the column (https only; a
--    published resource needs a link), and both carry over.
alter table public.resources alter column url type varchar(500);

-- 2. Tables 13 and 14: protocol_ref holds the protocol step's text, at most 500 characters. Checks,
--    not a type change, so the crisis_channel view (it reads crisis_events.protocol_ref) stays as it
--    is. A crisis event's step is copied from its item (tg_crisis_events_fill), so the item's limit
--    keeps every copy within the event's: that check can never refuse a crisis event.
alter table public.crisis_items
  add constraint crisis_items_protocol_ref_max check (char_length(protocol_ref) <= 500);
alter table public.crisis_events
  add constraint crisis_events_protocol_ref_max check (char_length(protocol_ref) <= 500);

-- 3. Table 11: a support request's disclosed copy is at most 2 KB as text.
alter table public.support_requests
  add constraint support_requests_disclosed_max_2kb check (octet_length(disclosed::text) <= 2048);

-- 4. Table 20. There is no limit on crisis_events.disclosed: a crisis event must never be refused
--    (2.1.6.4.7). The profile the copies are built from is limited instead, so that a crisis copy
--    can never pass 1 KB. Each field is counted the way the copies store it: the UTF-8 bytes of its
--    JSON string without the two quotes, so a hidden control character counts as its 6-byte escape.
--    Each field may use 3 bytes a character:
--      full_name 360, section 180, class_adviser 360.
--    A crisis copy is then at most 72 bytes (keys, grade, punctuation) + 360 + 180 + 360 = 972, and
--    a support request's copy adds c1-c4, at most 48 bytes: 1,020. Every name typed in the sign-up
--    form within its character limit fits, because the form counts UTF-16 units and a printable
--    character takes at most 3 bytes per unit. Only hidden characters, or a sign-up made outside the
--    form, can reach the limit.
alter table public.students
  add constraint students_full_name_bytes
    check (octet_length(to_jsonb(full_name)::text) - 2 <= 360),
  add constraint students_section_bytes
    check (octet_length(to_jsonb(section)::text) - 2 <= 180),
  add constraint students_class_adviser_bytes
    check (octet_length(to_jsonb(class_adviser)::text) - 2 <= 360);

comment on constraint crisis_items_protocol_ref_max on public.crisis_items is
  'Dec 2026 (12 December, Tables 13 and 14). protocol_ref holds the protocol step text, at most 500 characters.';
comment on constraint crisis_events_protocol_ref_max on public.crisis_events is
  'Dec 2026 (12 December). Copied from crisis_items, whose own check keeps it within 500, so this never refuses a crisis event.';
comment on constraint support_requests_disclosed_max_2kb on public.support_requests is
  'Dec 2026 (Table 11). At most 2 KB as text. A profile the database accepts makes a copy of at most 1,020 bytes.';
comment on constraint students_full_name_bytes on public.students is
  'Dec 2026 (12 December, decision 2). At most 360 bytes in the disclosed copies (UTF-8 JSON string, quotes excluded), so a crisis copy stays under 1 KB without a limit that could refuse a crisis event (2.1.6.4.7).';
comment on constraint students_section_bytes on public.students is
  'Dec 2026 (12 December, decision 2). At most 180 bytes in the disclosed copies; see students_full_name_bytes.';
comment on constraint students_class_adviser_bytes on public.students is
  'Dec 2026 (12 December, decision 2). At most 360 bytes in the disclosed copies; see students_full_name_bytes.';
