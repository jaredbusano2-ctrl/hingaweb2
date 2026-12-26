# HingaWeb: December 2026 changes

Branch `dec2026-manuscript-update`. It brings HingaWeb in line with the revised Capstone 1
manuscript and the panel's comments, following the December 2026 plan. There is one commit per
phase, then one per decision of 12 December. The branch is on GitHub
(`origin/dec2026-manuscript-update`). `main` is unchanged, and there is no pull request. Each
step's details and checks are in `docs/questions.md`, under "Dec 2026 Phase 1" to "Dec 2026 Phase
5", "Dec 2026 decisions of 12 December", and "Deploy D2".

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
- **Field sizes.** Checked against Tables 10-22. The first answer changed nothing. The
  deployment decisions below add four limits and keep the app's size for eight fields (see
  "Field sizes").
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

### Deployment decisions of 12 December

- **The check-in's usable point (aed1eae).** The performance check counts the check-in as
  usable when its first question's answers show. It used to wait for the review step's "Save
  check-in". In the local run under "Checks at the end", that is 3.35 s, within 5 s.
- **Supabase dashboard steps (b2c2a90).** `docs/deploy/supabase-dashboard-steps.md` lists what
  to set by hand on hingaweb-staging.
- **Field sizes (9ad0940).** Migration `20261212000400_field_sizes.sql`, with its own
  database test (`supabase/tests/17_field_sizes.test.sql`):
  - `crisis_items.protocol_ref` and `crisis_events.protocol_ref` hold the protocol step's text,
    at most 500 characters. They are CHECK rules, so the crisis channel view is unchanged. On the
    admin Reference page, "Protocol step" is now a text box that stops at 500 characters and
    shows the count.
  - `resources.url` is VARCHAR(500). The resource form refuses a longer link with "Use a link of
    500 characters or fewer." It never cuts a pasted link short.
  - `support_requests.disclosed` is at most 2 KB as text (a CHECK rule).
  - `students.full_name`, `section` and `class_adviser` have a byte limit: 360, 180 and 360
    bytes, counted the way the disclosed copies store them. Sign-up refuses a value over it with
    a plain message, for example "Type your full name again instead of pasting it. It has hidden
    characters that make it too long to save." Any name typed within the character limit fits.
    Only hidden characters can pass the byte limit.
  - There is no rule on `crisis_events.disclosed`, so a crisis event is never refused
    (2.1.6.4.7). The profile limits keep its copy under 1 KB: at most 972 bytes as text, 988 as
    stored. A database test signs up the largest profile the database accepts and records a
    crisis event with it.
  - No seed, demo or test row breaks a new rule. The longest profile among them is 15 bytes.
- **Demo data on staging (08ec6a6).** `scripts/staging-seed.js` loads the seed and the
  demo records onto hingaweb-staging only, in one transaction, when you run it. Each staff
  account gets a random password, saved only in `.staging-accounts.json` on your computer (git
  ignores it). Students get no password. It can add up to two test students, with consent
  recorded, from addresses you give in the terminal. The demo records moved to
  `scripts/demo-data.js`, which `demo-seed.js` also uses. The local demo data is the same as
  before, compared table by table.

### Staging site (13 December)

- **CSP and uploads (ec91f9c).** The CSP in `vercel.json` allows connections only to the
  hingaweb-staging Supabase address, instead of any `*.supabase.co`. A production site on another
  Supabase project needs that project's address there. `.vercelignore` keeps every secret and
  local-only file out of Vercel uploads, because CLI deploys do not leave out git-ignored files.
- **The site.** <https://hingaweb-staging.vercel.app> serves a preview build of this branch with
  `VITE_DEMO_CONTENT=true`, so the real hotlines show. It passed the 12 quick checks of deployment
  step D3 (`docs/questions.md`). `docs/deploy/vercel-staging.md` says what is set up and how to
  redeploy.
- **Your decisions after D3 (4c6efda).** Search engines are told not to index the staging address
  (`X-Robots-Tag: noindex`, on that host only). In demo content, every fictional office detail says
  it is a sample, for example "(sample, not a real contact)", and the hotlines carry no such label.
  The NCMH Crisis Hotline shows once per number with its network: 1553 (landline, toll-free
  nationwide), 0917 899 8727 (Globe/TM) and 0919 057 1553 (Smart/TNT), then 911. With demo content
  off, the hotlines and the placeholders are unchanged.

### Operations (deployment step D4, 13 December)

- **Restore test into the local stack.** `npm run restore:local -- <file.hwbak> --yes`
  (`scripts/restore-local.js`) loads a weekly backup into the local Supabase stack only and checks
  that every table has as many rows as the backup holds. It replaces everything in the local
  database, so the runbook says to run `npx supabase db reset` straight after. Tested with a
  backup of the local demo data: 52 of 52 tables matched.
- **Runbook.** `docs/runbook.md` describes the weekly manual backup on the custodian's computer
  (where the files go is a TODO until the school names its storage), the restore test, and the
  keep-alive checks. There is no backup workflow on GitHub.
- **Uptime monitor.** `docs/deploy/uptime-monitor.md`: three checks every 5 minutes, the student
  check-in page, the guidance dashboard and the database, for the monthly availability report.
- **Keep-alive.** The workflow is unchanged. On GitHub it is turned off (60 days without activity
  on `main`) and its last runs failed on a secret that is not a clean value (`docs/questions.md`,
  D4).
- **Your notes after D4 (44bd206).** The sample clinic's description is "Private counselling", and
  `check:copy` now checks the demo content too, so a banned word there fails it. `backup.js` runs
  the Supabase CLI without a shell, like `restore-local.js`, so no warning shows. Local demo mode
  uses `.env.demo.local` with `--mode demo`; the staging site has its own setting and still shows
  the demo content. New screenshots show the sample labels.

### Verification on the staging site (deployment step D5, started 13 December)

- **Size.** Each core view downloads 295 to 302 KB as the staging site serves it, under the 500 KB
  limit.
- **Speed, public view.** Where to get help: first paint 3.26 s (target 3 s, missed by 0.26 s),
  usable 3.47 s (target 5 s, met). Locally it was 2.83 s. The page paints nothing until its scripts
  have run, and Vercel compresses them less tightly than the local test server did. The signed-in
  views come next; then you get the cause and the smallest fix to decide on. No app code changes
  until then. You approved the static first-paint shell later that day (see "Mobile pass").
- **Security.** The RLS check of D2 gives the same result on the staging site. User tokens are
  ES256 and every function checks the token; the smoke test confirms that a real user's token is
  accepted.
- **Smoke test.** `node scripts/staging-smoke.js https://hingaweb-staging.vercel.app` runs the
  smoke test and times the signed-in views in one go. You type the addresses, the password and the
  codes into its browser window. It needs the demo data.
- **Demo data.** Loaded on 13 December, with one test student, after the account that had signed
  up first was removed (your approval). The MFA check passed. `docs/deploy/demo-accounts.md` lists
  the accounts to test and a 10-step script for the December 16 demo.

### Mobile pass (13 December)

- **The iPhone bug on the home page.** On iOS Safari 16.4 to 26.x, the three "How HingaWeb works"
  cards grew far past the right edge of the screen: each picture box took its width from its
  drawing, and the drawing took its size from the box. The card list now has one column that
  cannot grow, the drawing is positioned inside its 3:2 box, and phones cap the picture at 200 px
  tall. A new end-to-end test (`e2e/mobile/landing-cards.spec.js`) checks that each card is as
  wide as its list at 320, 390 and 430 px. On the iOS 26 engine it failed before the fix and
  passes after. The test projects run Playwright's WebKit 27.2, which never had the bug.
- **Other phone fixes.**
  - The check-in bar shows the answered count on its own line, with Back and Next below it, and
    stays under 80 px tall. The review step fits at 320 px, "Save check-in" included.
  - "Menu" never wraps.
  - Five-answer scales take two rows below 420 px, and the home page's mood picker below 640 px.
    Every answer fits whole on one line, with no hyphen, at every width tried from 320 px.
  - The admin Reference page no longer scrolls sideways at 320 px. "Refresh" and "Change" on the
    guidance screens keep their word whole.
  - The request detail's "Ratings and weights" table no longer breaks a weight or the score across
    two lines on a phone ("0.261" over "6"). It still scrolls sideways inside its box.
- **iPhone details.** Pages keep clear of the notch and the home bar and fill the screen with
  `svh`. While the note has focus, the check-in bar sits on top of the keyboard
  (`src/features/checkin/useKeyboardInset.js`).
- **Something on screen before the scripts.** `index.html` shows "HingaWeb", "Loading…" and a
  plain link to Where to get help until the app starts. Locally, the four timed views now paint
  first in 1.66 to 1.68 s (2.87 to 3.69 s before). The time until each is usable is unchanged.
  On the staging site, Where to get help now paints first in 1.41 s (3.26 s before, target 3 s)
  and is usable in 3.51 s (3.47 s before, target 5 s).
- **Test builds without demo content.** The e2e and performance checks build with
  `VITE_DEMO_CONTENT=false` whatever `.env.local` says (`playwright.config.js`), and
  `e2e/global-setup.js` stops a run that would test a demo build left on port 4173.
- **Older iPhones.** On an iOS 15.4 engine the student screens work at phone width. On iOS 15.0
  to 15.3 the app shows no styles at all. On 24 December you chose option a: the build now
  targets Safari and iOS 15.4 (item 16).
- **Size.** Each core view grew by 1.2 KB (check-in 289.1 KB).
- **For you:** `docs/deploy/real-phone-checklist.md`, 11 steps on one iPhone and one Android
  phone. Before and after pictures of the screens that changed are in
  `docs/screenshots/mobile-pass/`.

### Staging sign-in email (14 December)

- **What was wrong.** On staging a student got Supabase's default "Your sign-in link" email from
  Supabase's own sender, and the link went to http://localhost:3000. Sections 1, 3 and 4 of the
  dashboard steps had never been applied: the Site URL was Supabase's default, there were no
  redirect URLs, the code had 8 digits and lasted an hour, and both code emails were Supabase's
  link emails.
- **Fixed on hingaweb-staging** (Management API, with your approval): the Site URL and the redirect
  URLs are the staging address only, and the code has 6 digits and lasts 10 minutes. The two code
  emails ("Your HingaWeb code", the code and no link) go in once custom SMTP is on: on the free
  plan Supabase refuses template changes while its own sender is used.
- **A check, so it cannot slip through again.** `npm run check:staging` (runbook, section 6) reads
  the auth settings back and fails on a local Site URL or redirect URL, a code that is not 6
  digits for 10 minutes, a code email without the code or with a sign-in link, or custom SMTP off.
  It also runs the 12 quick checks of the public pages. No app code changed.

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
11. **Field sizes: the manuscript takes the app's size for eight fields** (decided 12
    December; see "Field sizes" below):
    - `students.full_name` 120, `students.section` 60, `students.class_adviser` 120 (Table 20);
    - `staff_accounts.display_name` 120;
    - `consent_records.instrument_version` 40;
    - `crisis_items.set_version` 20 (Table 14);
    - `resources.title` 160 (Table 18);
    - `triage_decisions.score` NUMERIC(7,4).
12. **Tables 13 and 14, `protocol_ref`:** it holds the protocol step's text, at most 500
    characters, in both tables.
13. **Table 20, `students`:** besides their character limits, `full_name`, `section` and
    `class_adviser` have a byte limit of 360, 180 and 360 bytes (UTF-8, as written in the
    disclosed copies). Sign-up shows a plain message when a pasted value with hidden characters
    passes it.
14. **Table 13, `crisis_events.disclosed` (JSONB, 1 KB):** there is no rule on the column, so a
    crisis event is never refused (2.1.6.4.7). The profile limits keep it within 1 KB: at most
    972 bytes as text, 988 as stored.
15. **Tables 11 and 18, now enforced as written:** `support_requests.disclosed` at most 2 KB (a
    CHECK rule) and `resources.url` VARCHAR(500). The sizes match the manuscript. Add the 2 KB
    rule to Table 11 if the table lists its CHECK rules.
16. **Table 2, minimum versions: the iPhone minimum becomes iOS 15.4** (option a, chosen 24
    December). The build targets Safari and iOS 15.4, Chrome and Edge 111, Firefox 114
    (`vite.config.js`). Table 2 says "iOS 15.4 or later" instead of iOS 15. Every iPhone that
    runs iOS 15 can update to 15.8. iOS 15.0 to 15.3 show the app without styles.
    - Android stays 8.0 or later, with Chrome 111 or later. Chrome 138 is the last version for
      Android 8 and 9, so those phones meet it with an updated Chrome.
17. **Resource library (content-based filtering, Table 18 `resources`, and the guidance role):**
    the library is drafted by the researchers and approved by the guidance office. The research
    team wrote 18 guides (title, plain-English summary, one link to a public page, and the four
    C1 to C4 tags). They are loaded as drafts, and a guide is published only when a guidance
    account approves it (Phase 15). The guidance office reviews them with
    `docs/resource-library-for-guidance-review.md`. Wherever the manuscript says the guidance
    office writes or supplies the resources, change it to say that the office reviews and
    approves them.

## Field sizes: Tables 10-22 against the app (decided 12 December)

Checked against `src/config/field-sizes.js` (what the forms allow) and the database. Most of these
fields are `text` with a CHECK rule (a length limit or a fixed list of values), not VARCHAR(n).
For the fixed lists the effect is the same.

**Different from the manuscript (12), and the decision:**

| Field                                | Manuscript   | Database                               | Form                     | Decision                              |
| ------------------------------------ | ------------ | -------------------------------------- | ------------------------ | ------------------------------------- |
| `students.full_name`                 | 100          | 2-120 characters, 360 bytes            | 120                      | the app's 120; the byte limit is new  |
| `students.section`                   | 30           | 1-60 characters, 180 bytes             | 60                       | the app's 60; the byte limit is new   |
| `students.class_adviser`             | 100          | 2-120 characters, 360 bytes            | 120                      | the app's 120; the byte limit is new  |
| `staff_accounts.display_name`        | 100          | 2-120                                  | 120                      | the app's 120                         |
| `consent_records.instrument_version` | 10           | 1-40                                   | 40                       | the app's 40                          |
| `crisis_items.set_version`           | 10           | 1-20                                   | 20                       | the app's 20                          |
| `crisis_items.protocol_ref`          | 100          | 2-500                                  | 500, with a count        | 500, the step's text (new limit)      |
| `crisis_events.protocol_ref`         | 100          | at most 500 (copied from the item)     | not a form field         | 500 (new limit)                       |
| `resources.title`                    | 200          | 2-160                                  | 160                      | the app's 160                         |
| `resources.url`                      | 500          | VARCHAR(500), https only               | a longer link is refused | the manuscript's 500 (new in the app) |
| `triage_decisions.score`             | NUMERIC(6,4) | NUMERIC(7,4)                           | not a form field         | the app's NUMERIC(7,4)                |
| `crisis_events.disclosed`            | JSONB, 1 KB  | no rule; at most 972 bytes (see below) | not a form field         | 1 KB, kept by the profile byte limits |

- Scores run from 1 to 5, so they would fit NUMERIC(6,4) as well.
- `crisis_events.disclosed` holds the student's name, grade, section and adviser, copied by the
  database when the crisis event is recorded. A rule on it could refuse a crisis event, so the
  profile it is copied from is limited instead. Each byte limit allows 3 bytes a character, so
  every name typed in the sign-up form within its character limit fits. The largest copy is 972
  bytes as text and 988 as stored. Before the byte limits, 4-byte symbols (an emoji, say) could
  take it to 1.27 KB.
- A byte limit counts the UTF-8 bytes of the value as a JSON string, without the quotes. A hidden
  control character counts as its 6-byte escape (`\u0001`). A pasted name full of them is refused
  with a message, never saved.

**Size rule now in the database (1):** `support_requests.disclosed` (2 KB): name, grade, section,
adviser and the four answers. A profile the database accepts makes at most 1,020 bytes.

**No size rule, but within the size by design (2):**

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

## Still waiting

- **On the guidance office (16 December):**
  - the wording of the six check-in questions (all `pending_guidance_approval`) and the three
    crisis items;
  - hotline names and numbers, and office hours (holidays stay a placeholder, decision 6);
  - the IPBM and external professional details;
  - the first two crisis protocol steps.

  `docs/placeholders.md` lists every placeholder.

- **On you:**
  - custom SMTP with Brevo on hingaweb-staging (`docs/deploy/supabase-dashboard-steps.md`,
    section 3). The Site URL, redirect URLs and code length are set (14 December), and the two
    code emails go in right after SMTP. Still at the hosted defaults: the minimum password length
    (section 2) and the two per-IP sign-in limits (section 6);
  - the demo accounts: add the authenticator on both staff accounts right away, then sign in once
    as the test student (`docs/deploy/demo-accounts.md`);
  - the keep-alive: set the two GitHub Actions secrets again and enable the workflow (runbook,
    section 1), and set up the uptime monitor (`docs/deploy/uptime-monitor.md`);
  - `.env.local`: remove the `VITE_DEMO_CONTENT` and `VERCEL_OIDC_TOKEN` lines (you said you
    would). Local demo mode then needs `--mode demo` (`docs/demo.md`);
  - the smoke test, once both authenticators are added:
    `node scripts/staging-smoke.js https://hingaweb-staging.vercel.app`;
  - the performance decision, after the smoke test has timed the signed-in views on the staging
    site, now with the static first-paint shell. Where to get help paints first in 1.41 s there
    (3.26 s before);
  - the real-phone test (`docs/deploy/real-phone-checklist.md`), on one iPhone and one Android
    phone.

## Checks at the end

Run on 2026-12-12 on the final code (08ec6a6):

- `npm run verify`: 469 tests passed in 67 files, plus lint, check:copy, check:colours, build,
  and check:bundle (each core view 287.8 to 293.4 KB compressed, under the 500 KB limit).
- `npm run test:db`: 17 files, 330 tests, PASS (on the plain seed).
- End-to-end: 90 passed, each phase on a fresh database. The mobile project skips the tests that
  add rows.

  | Phase  | 02  | 03  | 04  | 05  | 06  | 07  | 08  | 09  | suggestions |
  | ------ | --- | --- | --- | --- | --- | --- | --- | --- | ----------- |
  | Passed | 30  | 16  | 5   | 8   | 6   | 4   | 10  | 6   | 5           |

  On f3135dc, phase 02's accessibility check on /login failed once in the full run and passed 30
  of 30 on a rerun: the scan can start during the page's 150 ms fade-in, when text colours are
  still blending. In this run it passed the first time. That test file is unchanged.

On 2026-12-13, after the D3 follow-up and D4: `npm run verify` 482 tests in 69 files with all its
checks; e2e phase 03 16 passed on a demo build; the 12 quick checks and 4 more on the staging site;
the local restore test passed.

On 2026-12-13, after your notes on D4 (44bd206): `npm run verify` 484 tests in 69 files with all
its checks, both as is and with demo content off; the local backup and restore test passed again,
with no warning; on the redeployed staging site, the 12 quick checks and 5 more passed.

- Performance check (`e2e/phase-10/performance.spec.js`), run once on the local stack: the
  production build served with brotli compression, the local Supabase, the throttled profile (1
  Mbps down, 0.5 Mbps up, 400 ms round trip), and the median of 5 visits per view.

  | View              | First contentful paint (target 3 s) | Usable (target 5 s)                                                  |
  | ----------------- | ----------------------------------- | -------------------------------------------------------------------- |
  | Where to get help | 2.83 s, met                         | 2.86 s, met                                                          |
  | Check-in          | 3.27 s, missed                      | 3.35 s to the first question, met (5.79 s to the review step's Save) |
  | Resources         | 3.24 s, missed                      | 3.87 s, met                                                          |
  | Guidance queue    | 3.64 s, missed                      | 4.37 s, met                                                          |
  - These numbers are from the run on f3135dc. Since aed1eae the check-in counts as usable at
    its first question, which that run also timed. Nothing else in the check changed.
  - The five visits of each view agree within about 40 ms.
  - The three signed-in views show only a text-less placeholder until the account check
    (`my_account()`) answers, one more 400 ms round trip on this profile. They paint 0.4 to 0.8 s
    later than the public page. This is the likely reason they miss 3 s (not yet confirmed).
  - The official numbers need a deployed preview. Vercel serves over HTTP/2 from its edge, and
    this local server does not.

- `check:placeholders`: 27 listed. `build:pilot` still refuses, as it should until the office's
  answers and the scoring session are in.

On 2026-12-14, after the mobile pass: `npm run verify` 493 tests in 70 files with all its checks,
both as is and with demo content off (each core view 288.5 to 294.7 KB). End-to-end without demo
content, each phase on a fresh database, on five projects (desktop, mobile, and the iPhone SE, SE
(3rd generation) and 14 on WebKit 27.2). The phone projects skip the tests that add rows.

| Phase   | 02  | 03  | 04  | 05  | 06  | 07  | 08  | 09  | suggestions | mobile |
| ------- | --- | --- | --- | --- | --- | --- | --- | --- | ----------- | ------ |
| Passed  | 75  | 40  | 5   | 8   | 6   | 4   | 10  | 6   | 5           | 15     |
| Skipped | 0   | 0   | 20  | 32  | 24  | 16  | 40  | 24  | 20          | 0      |

After the ratings-table fix, phases 07 and 08 and the mobile spec ran again: 4, 10 and 15 passed.

On the redeployed staging site (a687c35, alias moved): the 12 quick checks and 5 more passed; the
landing-card check passed at 320, 390 and 430 px on the iOS 26.4, 26.0 and 16.4 engines and on
WebKit 27.2; Where to get help painted first in 1.41 s and was usable in 3.51 s.

Staging sign-in email (14 December): `scripts/staging-check.test.js` 9 passed. Lint clean, and the
whole unit suite passed: 502 tests in 71 files (9 new). `npm run check:staging` on
hingaweb-staging after the four fields: auth settings 3 of 6 (both templates and custom SMTP fail
until the SMTP step), site 12 of 12.
