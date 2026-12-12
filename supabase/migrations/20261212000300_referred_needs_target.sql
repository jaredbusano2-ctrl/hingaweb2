-- Dec 2026 · decision 3 (docs/questions.md, 2026-12-12): a referred request always names where it
-- was referred. The Phase 14 guard trigger refuses a move into 'referred' without a target, but a
-- later update could still clear referred_to while the status stayed 'referred', and an insert was
-- never checked. This table rule covers every write. Before it was added, the seed, the demo data
-- and the local database were checked: no referred request lacked a target.
alter table public.support_requests
  add constraint support_requests_referred_needs_target
  check (status <> 'referred' or referred_to is not null);
comment on constraint support_requests_referred_needs_target on public.support_requests is
  'Dec 2026 (decision 3, Table 11). A referred request names its target (one of the four in referred_to).';
