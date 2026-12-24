# Demo mode

Demo mode is for **local demos and screenshots only**. It has two separate parts:

- **Sample content:** names, hours, rooms and hotlines shown in the app.
- **Sample records:** students, check-ins, requests and similar rows in the local database.

You can use either part on its own. The team decision behind this is recorded in
`docs/questions.md` under "Demo mode". The one exception is the staging project, which gets the
same sample records from its own script (section 3).

> **Never run the demo seed on a hosted project.** `scripts/demo-seed.js` refuses to run unless
> `VITE_SUPABASE_URL` in `.env.local` points at `127.0.0.1` or `localhost`. Never copy demo data
> into `supabase/seed.sql` or a migration. Only `scripts/staging-seed.js` loads them onto a hosted
> project, and only onto hingaweb-staging.

## 1. Sample content (`VITE_DEMO_CONTENT`)

When `VITE_DEMO_CONTENT=true`, `src/config/site.js` and `src/content/directory.js` show the sample
values from `src/content/demo-content.js` instead of the `[[...]]` placeholders. The placeholders in
those two files are not changed.

- **The hotlines are real public lines, labelled by network and never marked as samples:** the
  NCMH Crisis Hotline once per number (1553, landline, toll-free nationwide; 0917 899 8727,
  Globe/TM; 0919 057 1553, Smart/TNT), then the 911 National Emergency Hotline. Each number has
  its own Call button.
- **Everything else is fictional, and says so on screen:** the person's and the clinic's names,
  the room, the hours, the `000` phone numbers and the `example.org` emails each end with a label
  such as "(sample, not a real contact)" (decision of 13 December).
- **New screenshots show these labels.** The labels stay (decision of 13 December), so every
  screenshot taken in demo mode from now on, for the manuscript or a presentation, shows them next
  to the sample details. Screenshots taken before 13 December do not have them.
- **Translations are not covered:** `src/copy/ceb.js` and `src/copy/tl.js` stay placeholders.

### Turn it on

Create `.env.demo.local` in the repo root. Git ignores it. It holds one line:

```
VITE_DEMO_CONTENT=true
```

Then run the app in the `demo` mode:

```bash
npx vite --mode demo                                  # dev server
npx vite build --mode demo && npx vite preview --port 4173   # built app
```

You can also set the variable for a single command. In Git Bash:

```bash
VITE_DEMO_CONTENT=true npx vite build && npx vite preview --port 4173
```

### Turn it off

1. Run the normal commands (`npm run dev` and `npm run build`) without `--mode demo`.
2. Rebuild before you run e2e tests or deploy. The built `dist/` keeps whatever it was built with.

Do not put `VITE_DEMO_CONTENT=true` in `.env` or `.env.local`. Every normal run, and the unit tests,
would then use the sample values.

To check that a build is clean:

```bash
npx vite build && grep -rlE "NCMH|Room 101" dist   # prints nothing when demo content is off
```

### Safety

`npm run build:pilot` runs `scripts/check-placeholders.js --strict`. The check fails if
`VITE_DEMO_CONTENT` is `"true"` in either of these places:

- the environment
- any `.env*` file in the repo root

So a local `npm run build:pilot` refuses while `.env.demo.local` holds the line. Vercel never sees
that file (`.vercelignore` leaves out every `.env*` file); the staging site gets the flag from its
own Preview setting (`docs/deploy/vercel-staging.md`).

## 2. Sample records (`scripts/demo-seed.js`)

Load the records into the local database only, starting from a fresh reset:

```bash
npx supabase db reset            # normal migrations + supabase/seed.sql
node scripts/demo-seed.js        # adds the demo records on top
node scripts/dev-enrol-totp.js   # staff authenticator secrets (a reset clears them)
```

The script uses `docker exec` with `psql` inside the local `supabase_db_<project_id>` container, so
it needs no extra packages. It runs only once per reset; a second run stops with a message.
`npm run db:seed` runs the same script.

### What it adds

- **10 fictional students** in grades 11 and 12, all with emails `demo.studentNN@example.test`.
  They sign in with an emailed code, like every student (see "Signing in" below).
  - 7 have both consents.
  - 2 are waiting for parental consent.
  - 1 has withdrawn parental consent.
- **14 check-ins for `student.full@example.test`** (Ana Reyes) spread over the last 6 weeks, so My
  Trends has a real shape. The `checkins_stamp` trigger is turned off only while these backdated
  rows are inserted.
- **8 support requests** saved through `create_support_request`.
  - Every score and band comes from `saw.js` and `scoring-config.js`. The script stops if the
    sample ratings stop producing all of P1, P2, P3 and For Review.
- **Guidance actions done as `guidance.one`:** opening requests, changing statuses, office tags and
  one overdue follow-up. This fills the queue markers and the audit trail. Phase 14: the two
  referrals name their targets (guidance office, IPBM), Carlo's request has one contact attempt,
  and Ana's (`student.full`) has three, so her "My requests" card shows the open-door message.
- **Crisis items:** none are added. The demo uses the three v1-draft items from `supabase/seed.sql`
  (Phase 13), which still wait for the guidance office to agree them.
- **2 crisis events:** one active, and one acknowledged and resolved.
- **Resources:** the HingaWeb resource library (24 December 2026): 18 guides written by the team,
  each linked to one public page. The text is in `src/content/resource-library.js` and the tags are
  in `scripts/resource-library.js`.
  - 17 are published, approved by `guidance.one`. The five `example.org` seed resources keep their
    ids and take five of the guides.
  - "Sleep and routine" stays the draft (seed resource 5), so the approval step can still be shown.
  - After a check-in of (2, 2, 2, 5), mostly about coping, "Move a little: short activity to ease
    stress" comes first. Hannah's (5, 1, 1, 1) shows "Deadlines and putting things off" first.
    Bea's (4, 4, 3, 3) shows "Exam stress: staying steady before tests" first.
  - On a real database the same guides go in as drafts only (`scripts/load-library.js`, see
    docs/runbook.md section 7), and the guidance office approves each one.
- **Staff authenticator secrets:** `guidance.one` and `admin.one` get a TOTP factor with the fixed
  local-only secret in `src/features/auth/devTotp.js`, also saved to `.dev-totp.json`
  (git-ignored); `dev-enrol-totp.js` then reports "already enrolled". In the dev server, the staff
  verify screen shows the current code for these two accounts and also accepts `123456`. These
  secrets are public (the repo is public): never use them on staging or the pilot.

The demo guides are the team's resource library. Before the pilot, the guidance office approves the
real copy of each guide on its Resources screen. The office approves the guides; it does not write
them.

Requests, audit entries and crisis events carry the time the script ran, because the database
stamps them. Only the check-ins are backdated.

### Signing in (Phase 12)

- **Students** (`student.full@example.test`, the `demo.studentNN` accounts, and any you register)
  have no password. Enter the email on the log-in page and press **Send me a code**. Then open
  the local inbox, Mailpit, at <http://127.0.0.1:54324>, open the newest "Your HingaWeb code"
  email, and type the 6-digit code. A code works for 10 minutes.
- **My Journal** shows Ana's four check-in notes. It opens for 10 minutes after a code. After that
  it locks and asks for a new code, which arrives in Mailpit the same way.
- **Staff** are unchanged: the dev password `LocalOnly-Pass-2026`, then the authenticator code.

### Approving resources (Phase 15)

- **The administrator** (`admin.one`) adds and tags resources under **Resources**. A new or edited
  resource is a draft. The admin can no longer publish it, only take one down.
- **The guidance office** (`guidance.one`) opens **Resources** in its own menu. "Sleep and routine"
  waits there for approval. **Approve and publish** puts it on the public Guides page, with
  `guidance.one` recorded as the approver. **Withdraw approval** takes it off again.
- The office tag screen shows each tag's meaning in the office's own words (draft until the
  December 16 review).

### Remove the demo records

Run `npx supabase db reset`. The e2e specs expect the plain seed, so always reset before you run
them.

## 3. Demo data on hingaweb-staging (`scripts/staging-seed.js`)

The same records, plus `supabase/seed.sql`, on the hosted staging project. Fictional people only:
never load real student data. Run it yourself, once, from the repo root, after
`npx supabase login` and `npx supabase link --project-ref tjlxojwqjjgomgeglxdf`:

```powershell
$env:STAGING_TEST_STUDENT_EMAILS = "first.tester@example.com,second.tester@example.com"  # optional
node scripts/staging-seed.js
```

- **Where it runs.** Only on hingaweb-staging. It stops unless the CLI lists that project under
  that name, the repo is linked to it, and the project has no accounts or reference data yet. It
  works through `supabase db query`, so it needs no database password and no API key.
- **One transaction.** If any statement fails, nothing is saved. If the answer is lost on the way
  back, it asks the database whether the load was saved before it reports anything.
- **Passwords.** No shared password. Each staff account (`guidance.one`, `admin.one`) gets its own
  random password, made on your computer and saved only in `.staging-accounts.json`. Git ignores
  that file; never share it. Students have no password: they sign in with an emailed code, and
  `example.test` addresses receive no mail, so nobody can sign in as a demo student. Staff display
  names end in "(demo)".
- **Test students.** Up to two accounts from `STAGING_TEST_STUDENT_EMAILS`: inboxes you control,
  set only in your terminal and never written to a file. They are "Test Student One" and "Two",
  grade 12, section TEST-A, with parental consent and assent already recorded. They sign in on the
  staging site with an emailed code, once the staging email settings are done
  (`docs/deploy/supabase-dashboard-steps.md`).
- **The MFA check.** After the load, it checks on the staging database that guidance sees no
  requests or crisis events with only a password, and sees them with the authenticator code.
- **Then, right away:** sign in as each staff account at
  <https://hingaweb-staging.vercel.app/staff/login> and register an authenticator. Until then,
  whoever has the password could register theirs.

It runs only once: a second run stops while `.staging-accounts.json` exists or the project has any
accounts. It was rehearsed on the local stack on 12 December (`docs/questions.md`, "Deploy D2").
