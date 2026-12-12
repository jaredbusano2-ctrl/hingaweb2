# HingaWeb: December 2026 changes

Branch `dec2026-manuscript-update`. It brings HingaWeb in line with the revised Capstone 1
manuscript and the panel's comments, following the December 2026 plan. There is one local commit
per phase. Nothing is pushed. Each phase's details and checks are in `docs/questions.md`, under
"Dec 2026 Phase 1" to "Dec 2026 Phase 5".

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

- The 24/7 hotlines sit above every list of guides.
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
   page):** the 24/7 hotlines are above the list.
5. **Check-in (the flow figure and its description):** a Review step before saving, with an Edit
   button for each answer. "Save check-in" is only on the review.
6. **Log in:** a new code can be sent 60 seconds after the last one, with a countdown.
7. **My Journal:** it asks for its own emailed code each time. It stays open for 10 minutes in
   that tab, and closing the tab or logging out locks it.
8. **Crisis alert (2.1.6.1.6, 2.1.6.4.7):** there is no text message. Staff are alerted on the
   crisis channel screen only. Take the SMS gateway and the database webhook out of the
   architecture and deployment descriptions.
9. **Support request detail (Fig 23):** the timeline of staff actions.
10. **Waiting for the tables file** (`docs/HingaWeb_Manuscript_Tables_8_and_10-22.md`, not
    received): the Table 8 example test, and the check of each field size against Tables 10-22.
    Either could add items to this list.

## Still waiting

- **On the guidance office (16 December):**
  - the wording of the six check-in questions (all `pending_guidance_approval`) and the three
    crisis items;
  - hotline names and numbers, and office hours (holidays stay a placeholder, decision 6);
  - the IPBM and external professional details;
  - the first two crisis protocol steps.

  `docs/placeholders.md` lists every placeholder.

- **On you:**
  - the tables file;
  - whether a referred request must always keep its target (a CHECK constraint, not added);
  - whether log out should go home before signing out, so it always lands on the home page;
  - the hotlines shown twice on the request-sent screen and the student home;
  - the manual performance check, which waits for "Save check-in" on the first check-in screen;
  - pushing the branch.

## Checks at the end

Run on 2026-12-12 on the final code (4c81317):

- `npm run verify`: 452 tests passed and 1 todo (the Table 8 test) in 65 files, plus lint,
  check:copy, check:colours, build, and check:bundle.
- `npm run test:db`: 15 files, 296 tests, PASS.
- End-to-end: 90 passed, none failed, each phase on a fresh database. The mobile project skips
  the tests that add rows.

  | Phase  | 02  | 03  | 04  | 05  | 06  | 07  | 08  | 09  | suggestions |
  | ------ | --- | --- | --- | --- | --- | --- | --- | --- | ----------- |
  | Passed | 30  | 16  | 5   | 8   | 6   | 4   | 10  | 6   | 5           |

  The phase-10 performance check is manual (it needs a deployed preview) and was not run.

- `check:placeholders`: 27 listed. `build:pilot` still refuses, as it should until the office's
  answers and the scoring session are in.
