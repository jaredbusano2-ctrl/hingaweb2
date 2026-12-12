# HingaWeb: December 2026 changes

Branch `dec2026-manuscript-update`. It brings HingaWeb in line with the revised Capstone 1
manuscript and the panel's comments, following the December 2026 plan. There is one commit per
phase, then one per decision of 12 December. The branch is on GitHub
(`origin/dec2026-manuscript-update`). `main` is unchanged, and there is no pull request. Each
step's details and checks are in `docs/questions.md`, under "Dec 2026 Phase 1" to "Dec 2026 Phase
5" and "Dec 2026 decisions of 12 December".

## What changed

### Phase 1: interface fixes (177a4f3)

- One spacing scale: 4, 8, 12 and 16 px inside cards, card padding 20 px (24 px on wider
  screens), and 24 px between page sections.
- Dates and counts are right-aligned. The request queue shows contact attempts in their own
  "Attempts" column.
- Every stored text field stops at its data-dictionary size (`src/config/field-sizes.js`). The
  two 1000-character notes show a character count.

### Phase 2: resend countdown and the journal's own code (8834462)

- "Send a new code" waits 60 seconds and shows the countdown.
- My Journal asks for its own emailed code each time it is opened. It then stays open in that tab
  for 10 minutes, a window set in one place (`journal_unlock_minutes()`). Closing the tab or
  logging out locks it again. New table: `journal_unlocks`.
- The audit trail gains `new_value`: the new status, or the referral target.

### Phase 3: review before saving (e3eda1e)

- Both check-in paths end on a Review step. It lists every answer with an Edit button, and it is
  the only step with "Save check-in". The safety items still open the crisis screen from every
  step, the review included.
- Each check-in question has `status: 'pending_guidance_approval'`. A pilot build refuses any
  question that is not approved. `docs/checkin-questions-for-review.md` is the list for the
  guidance office's review on 16 December.

### Phase 4: recommendations (6d82530)

- The 24/7 hotlines sit above every list of guides (once per screen since 12 December).
- When two guides match a check-in equally well, the one the office approved most recently comes
  first, then title A to Z.
- Drafts and taken-down guides never reach a student. The database rules, the ranking function,
  and the page each have a test for this.

### Phase 5: monitoring and clean-up (4c81317)

- Each request shows a timeline of staff actions: what was done, the new status or referral
  target, who did it, and when. It never shows what the student wrote.
- A test for the SAW example: the check-in (4,5,2,3) scores 4.0496 and is P1.
- The crisis text message is removed (the `notify-crisis` function, its settings, and its runbook
  section). Staff still get the on-screen alert on the crisis channel.
- `.env.example` names every setting the app, the scripts, and the tests read.

### Decisions of 12 December

- **Table 8 (7055cbc).** The example is now a test. Both check-ins give the manuscript's cosines
  to 4 decimals and rank the five resources in its order: (4,5,2,3) gives R5, R2, R4, R1, R3, and
  (2,2,5,3) gives R3, R4, R5, R1, R2. The code needed no change.
- **Field sizes.** Checked against Tables 10-22. Nothing changed; the differences are listed
  under "Field sizes" below.
- **Hotlines once, at the top (458c423).** The request-sent screen and the student home
  showed the hotlines twice. On the request-sent screen, the hotline card now comes before any
  guides. On the student home, the "If you need help right now" section moves above the guides.
  The guides then leave out their own hotline card. A visitor's home page, the crisis screen, the
  referral directory, and the hotline list in `src/content/directory.js` are unchanged.
- **A referred request names its target (8600450).** New rule on `support_requests`:
  `CHECK (status <> 'referred' OR referred_to IS NOT NULL)`. No seed or demo row broke it. It
  has its own database test.
- **Log out (af220e1).** The order is journal_lock(), then the sign-out, then the move
  to the home page. The sign-out and the move happen as one step. Log out now always ends on the
  home page, never on /login, with no error and no glimpse of a protected page.
- **Performance check (f3135dc).** The check-in now counts as ready when the review
  step's "Save check-in" shows, after the check answers each question (nothing is saved). One
  run now measures every view, even when one misses its target. On the local stack, "Where to
  get help" meets both targets. The signed-in views miss the 3-second first paint, and the
  check-in also misses 5 seconds to its review step. The numbers are under "Checks at the end".

## Manuscript updates needed

1. **Data dictionary and ERD: the new table `journal_unlocks`** (Phase 2). It holds one row per
   student and no note text. RLS is on with no policies; only the four journal functions use it,
   and no staff account can.

   | Column         | Type        | Key / rule                                          | Description                                |
   | -------------- | ----------- | --------------------------------------------------- | ------------------------------------------ |
   | `student_id`   | UUID        | PK; FK to `students(id)`, deleted with the student  | The student                                |
   | `requested_at` | TIMESTAMPTZ | nullable                                            | When the journal last asked for a code     |
   | `key_hash`     | TEXT        | nullable; 64 hex characters; set with `unlocked_at` | SHA-256 of the key held by the open tab    |
   | `unlocked_at`  | TIMESTAMPTZ | nullable; set with `key_hash`                       | When the journal was opened with that code |

   ERD: `students` 1 to 0..1 `journal_unlocks`.

2. **Table 19, `staff_access_audit`:**
   - the new column `new_value`, VARCHAR(22), nullable. On a `state_change` row it is the new
     state (`pending`, `reviewed`, `referred`, `resolved`); on a `referral` row it is the target
     (`guidance_office`, `ipbm`, `external_professionals`, `hotline`); on every other row it is
     empty. Only the database writes it, and the trail stays INSERT and SELECT only;
   - the actions `follow_up` and `contact_attempt` (both request actions). The full list is
     `view_request`, `state_change`, `referral`, `tag`, `follow_up`, `contact_attempt`,
     `view_crisis`, `crisis_acknowledged`, `crisis_resolved`.
3. **Content-based filtering (2.2.2.4, Equation 2, Table 8):** only approved resources are
   ranked. Equal similarities go to the most recently approved resource first (`verified_at`),
   then title A to Z. Similarities closer than 1e-9 count as equal, because the computer can get
   two equal similarities about 2e-16 apart.
4. **Suggested resources (Fig 13, and the suggested guides after a check-in and on the home
   page):** the 24/7 hotlines are above the list, once per screen. On the student home, the "If
   you need help right now" section comes before the suggested guides.
5. **Check-in (the flow figure and its description):** a Review step before saving, with an Edit
   button for each answer. "Save check-in" is only on the review.
6. **Log in:** a new code can be sent 60 seconds after the last one, with a countdown.
7. **My Journal:** it asks for its own emailed code each time. It stays open for 10 minutes in
   that tab, and closing the tab or logging out locks it. Log out locks the journal, signs out,
   and opens the home page.
8. **Crisis alert (2.1.6.1.6, 2.1.6.4.7):** there is no text message. Staff are alerted on the
   crisis channel screen only. Take the SMS gateway and the database webhook out of the
   architecture and deployment descriptions.
9. **Support request detail (Fig 23):** the timeline of staff actions.
10. **Table 11, `support_requests`: a new CHECK rule,** `support_requests_referred_needs_target`:
    `CHECK (status <> 'referred' OR referred_to IS NOT NULL)`. A referred request always names
    its target (one of the four in `referred_to`). Before, a trigger refused only the move into
    `referred` without a target, so a later change could still clear the target.
11. **Tables 10-22, field sizes:** depending on your decision under "Field sizes" below, either
    the manuscript or the app changes.

## Field sizes: Tables 10-22 against the app (not changed)

Checked against `src/config/field-sizes.js` (what the forms allow) and the local database. The
database keeps these fields as `text` with a CHECK rule (a length limit or a fixed list of
values), not as VARCHAR(n). For the fixed lists the effect is the same.

**Different (12):**

| Field                                 | Manuscript    | Database                                  | Form (`field-sizes.js`)  |
| ------------------------------------- | ------------- | ----------------------------------------- | ------------------------ |
| `students.full_name`                  | 100           | 2-120                                     | 120                      |
| `students.section`                    | 30            | 1-60                                      | 60                       |
| `students.class_adviser`              | 100           | 2-120                                     | 120                      |
| `staff_accounts.display_name`         | 100           | 2-120                                     | 120                      |
| `consent_records.instrument_version`  | 10            | 1-40                                      | 40                       |
| `crisis_items.set_version`            | 10            | 1-20                                      | 20                       |
| `crisis_items.protocol_ref`           | 100           | at least 2, no maximum (longest now 73)   | no maximum               |
| `crisis_events.protocol_ref`          | 100           | no limit (copied from the crisis item)    | not a form field         |
| `resources.title`                     | 200           | 2-160                                     | 160                      |
| `resources.url`                       | 500           | no length limit (https only)              | no maximum               |
| `triage_decisions.score`              | NUMERIC(6,4)  | NUMERIC(7,4)                              | not a form field         |
| `crisis_events.disclosed`             | JSONB, 1 KB   | no size rule; see the note                | not a form field         |

- Scores run from 1 to 5, so they fit NUMERIC(6,4) as well.
- `crisis_events.disclosed` holds the student's name, grade, section, and adviser, copied by the
  database. With the current limits it takes at most about 0.4 KB in plain letters and 0.7 KB
  with accented letters. It could reach 1.27 KB only if every character were a 4-byte symbol
  (an emoji, say). With the manuscript's name sizes it stays under 1 KB even then (992 bytes as
  text, 1,008 as stored).

**No size rule, but within the size by design (3):**

- `support_requests.disclosed` (2 KB): name, grade, section, adviser, and the four answers; at
  most about 1.3 KB even in the 4-byte case.
- `triage_decisions.guardrails` (256 B): the rule snapshot. The largest possible one (all three
  rules fired) is 225 bytes as JSON text, but Postgres stores it in 296 bytes. Over 256 B if the
  manuscript means the stored size.
- `resources.attributes` (256 B): the shape rule allows only the four topics with whole numbers 0
  to 5, about 64 bytes.

**Match or fit (13):** `checkins.note` and `support_requests.note` (1000 in both),
`crisis_items.label` (200), and every fixed list of values: `support_requests.status` (longest
value 8 characters of 10) and `concern_type` (8 of 10), `triage_decisions.band` (2),
`office_tags.tag` (6), `consent_records.type` (8) and `status` (9), `staff_accounts.role` (13),
`staff_access_audit.action` (19 of 20), `prompt_events.type` (9) and `outcome` (12).

To follow the manuscript, the app needs a new migration and `field-sizes.js` changed together:
six limits go down (the three student fields, the staff display name, the two version fields),
one goes up (the resource title), three are added (both protocol steps and the resource link),
and the score becomes NUMERIC(6,4). Existing rows must fit the lower limits first; this has not
been checked. Or the manuscript takes the app's sizes.

## Still waiting

- **On the guidance office (16 December):**
  - the wording of the six check-in questions (all `pending_guidance_approval`) and the three
    crisis items;
  - hotline names and numbers, and office hours (holidays stay a placeholder, decision 6);
  - the IPBM and external professional details;
  - the first two crisis protocol steps.

  `docs/placeholders.md` lists every placeholder.

- **On you:**
  - the field sizes: the manuscript's or the app's, field by field (see "Field sizes");
  - a deployed preview, for the official performance check. The numbers below are from the local
    stack. If the preview confirms them, decide whether the signed-in views' first paint should be
    made faster (an app change).

## Checks at the end

Run on 2026-12-12 on the final code (f3135dc):

- `npm run verify`: 460 tests passed in 66 files, plus lint, check:copy, check:colours, build,
  and check:bundle (each core view 287.6 to 293.2 KB compressed, under the 500 KB limit).
- `npm run test:db`: 16 files, 305 tests, PASS.
- End-to-end: 90 passed, each phase on a fresh database. The mobile project skips the tests that
  add rows.

  | Phase  | 02  | 03  | 04  | 05  | 06  | 07  | 08  | 09  | suggestions |
  | ------ | --- | --- | --- | --- | --- | --- | --- | --- | ----------- |
  | Passed | 30  | 16  | 5   | 8   | 6   | 4   | 10  | 6   | 5           |

  Phase 02's accessibility check on /login failed once in the full run and passed 30 of 30 on a
  rerun. The scan can start during the page's 150 ms fade-in, when text colours are still
  blending. That test file is unchanged.

- Performance check (`e2e/phase-10/performance.spec.js`), run once on the local stack: the
  production build served with brotli compression, the local Supabase, the throttled profile (1
  Mbps down, 0.5 Mbps up, 400 ms round trip), and the median of 5 visits per view.

  | View                | First contentful paint (target 3 s) | Usable (target 5 s)                               |
  | ------------------- | ----------------------------------- | ------------------------------------------------- |
  | Where to get help   | 2.83 s, met                         | 2.86 s, met                                       |
  | Check-in            | 3.27 s, missed                      | 5.79 s to the review step's Save, missed (first question 3.35 s) |
  | Resources           | 3.24 s, missed                      | 3.87 s, met                                       |
  | Guidance queue      | 3.64 s, missed                      | 4.37 s, met                                       |

  - The five visits of each view agree within about 40 ms.
  - The three signed-in views show only a text-less placeholder until the account check
    (`my_account()`) answers, one more 400 ms round trip on this profile. They paint 0.4 to 0.8 s
    later than the public page. This is the likely reason they miss 3 s (not yet confirmed).
  - The official numbers need a deployed preview. Vercel serves over HTTP/2 from its edge, and
    this local server does not.

- `check:placeholders`: 27 listed. `build:pilot` still refuses, as it should until the office's
  answers and the scoring session are in.
