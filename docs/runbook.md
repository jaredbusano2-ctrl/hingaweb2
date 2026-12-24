# HingaWeb pilot runbook

For the proponent who holds the administrator role (the custodian, 2.1.6.4.3), under the research
adviser's supervision. Every task here is manual unless it says "automatic".

## 1. Every day — keep-alive (automatic, 2.1.6.4.2)

- `.github/workflows/keep-alive.yml` runs once a day and reads one published resource id. GitHub
  runs scheduled workflows only from the default branch, so the copy on `main` is the one that runs.
- GitHub → repository → Settings → Secrets and variables → Actions → set `SUPABASE_URL` and
  `SUPABASE_PUBLISHABLE_KEY` (the same two values Vercel uses). `SUPABASE_URL` is only the project
  address, for example `https://tjlxojwqjjgomgeglxdf.supabase.co` for hingaweb-staging: no quotes,
  no spaces or line break, no `/` at the end. When the pilot project exists, change both to it.
- If a run fails, GitHub emails the repository owner. Open the Supabase dashboard: if the project
  says **Paused**, press **Restore**, then re-run the workflow (Actions → Keep-alive → Run workflow).
  Write the date in `docs/questions.md` under "Pause events".
- A run that fails with **exit code 3** has a secret that is not a clean value: set it again.
- **Monthly:** in a public repository, GitHub turns off scheduled workflows after 60 days with no
  repository activity. Open Actions → Keep-alive. If it says the workflow is disabled, press
  **Enable workflow**, then **Run workflow**, and check that the run is green.
- The uptime monitor (`docs/deploy/uptime-monitor.md`) also queries the database every 5 minutes,
  so the project stays awake even while this workflow is off.

## 2. Every week — encrypted backup (2.1.6.4.3)

Manual, on the custodian's own computer. Only the pilot project needs it: hingaweb-staging holds
demo data only and is not backed up.

Needs: Node 24, this repository, **Docker Desktop running** (`supabase db dump` runs `pg_dump` inside
a container, the same Docker you use for the local stack), and a folder that the **school** controls
(for example a synced school drive folder): `[[SCHOOL:backup_storage_location]]`.

**Upload destination: TODO.** The school has not named its storage yet. Until it does, keep the
encrypted `.hwbak` files in one folder on the custodian's computer only, never in the repository or
a chat. When it is named, move the files there and write its name in this section.

1. Supabase → **Connect** → copy the **Session pooler** connection string (includes the database
   password). Never commit it, never paste it in chat.
2. Choose a passphrase of at least 16 characters. Keep it in the school's password store, not in a
   file next to the backups. Without it no backup can be read.
3. Run (one line, in a terminal):

   ```bash
   SUPABASE_DB_URL='<connection string>' BACKUP_PASSPHRASE='<passphrase>' npm run backup -- --out '<school folder>'
   ```

   On Windows PowerShell set the two values with `$env:SUPABASE_DB_URL='...'` and
   `$env:BACKUP_PASSPHRASE='...'`, then run `npm run backup -- --out '<school folder>'`. Clear them
   afterwards with `Remove-Item Env:SUPABASE_DB_URL, Env:BACKUP_PASSPHRASE`.

4. Check the output: a file `hingaweb-YYYY-MM-DD.hwbak`, its sha256, and
   `data.sql has auth.users rows: yes`. If it says **NO**, the student accounts were not exported:
   stop and raise it in `docs/questions.md` before relying on the backups. The date in the name is
   UTC, so a backup made before 8:00 in Manila carries the previous day's date.
5. Write the date, file name, and sha256 in the backup log the adviser keeps.
6. Keep exports only as long as the pilot needs them (2.1.6.2.5):
   `[[SCHOOL:backup_retention_rule]]`. Delete older files from the school folder.
7. After the first backup, and then once per term, run the restore test (section 3).

The plain SQL never touches your disk outside a private temporary folder, and that folder is
deleted when the script ends. Storage files are not included; HingaWeb stores no student files.

## 3. After the first backup, then once per term — restore test (2.1.6.4.3)

Prove that a backup can be read and restored. The test runs on the custodian's computer, into the
local Supabase stack, never into a hosted project.

Needs: Docker Desktop running, this repository with the same migrations as the live project, and
the local stack started (`npx supabase start`).

1. Run, in PowerShell, with the backup's passphrase:

   ```powershell
   $env:BACKUP_PASSPHRASE = '<passphrase>'
   npm run restore:local -- '<folder>\hingaweb-YYYY-MM-DD.hwbak' --yes
   Remove-Item Env:BACKUP_PASSPHRASE
   ```

   `scripts/restore-local.js` decrypts the backup in memory, resets the local database to this
   repository's migrations (everything in the local database is replaced), loads the backup's data
   in one transaction, and compares. A wrong passphrase stops it before anything changes.

2. Read the result. It passes only if every table has as many rows as the backup holds and the
   public tables are the same. Check that the sha256 it prints is the one in the backup log. It
   also prints each public table's row count: the live project's counts (Supabase → SQL editor)
   should match, apart from activity after the backup.
3. Run `npx supabase db reset` straight away. The local database then holds the seed again instead
   of the pilot data.
4. Write the date, the file, and PASSED or FAILED in the backup log. If it failed, raise it in
   `docs/questions.md`.

Tested on 13 December 2026 with a backup of the local demo data: 52 of 52 tables matched, and a
wrong passphrase was refused before anything changed.

### If the live project is lost

Restore the newest backup into a **new** Supabase project, never into one that holds data.

1. Supabase → **New project**, same region. Copy its Session pooler connection string.
2. Decrypt the backup into an **empty** folder outside the repository:

   ```bash
   BACKUP_PASSPHRASE='<passphrase>' npm run backup -- --decrypt '<file.hwbak>' --out '<empty folder>'
   ```

3. Restore with `psql` (PostgreSQL client tools):

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --file roles.sql --file schema.sql \
     --command 'SET session_replication_role = replica' \
     --file data.sql \
     --dbname '<new project connection string>'
   ```

4. Point the site and the functions at the new project (its address and keys), then delete the
   decrypted folder.

## 4. Every month — availability report (2.1.6.4.1)

- Set up the external uptime monitor in `docs/deploy/uptime-monitor.md`: the student check-in
  page, the guidance dashboard and the database, every 5 minutes.
- Each month record the uptime % of each check. Record outages caused by Vercel or Supabase separately
  (do not leave them out). Target: 99.0 % each, excluding announced maintenance.

## 5. Scoring session (2.2.2.2–2.2.2.3)

1. Put each rater's 4×4 matrix in a JSON file shaped like `scripts/ahp.example.json` (keep it out of
   the repository if your ethics rules require).
2. `npm run ahp -- <file.json>`; re-elicit any rater whose CR is 0.10 or more.
3. Paste the printed `WEIGHTS` line into `supabase/functions/_shared/scoring-config.js`; set the
   agreed `THRESHOLDS`, `GRAY_ZONE_HALF_WIDTH`, guardrails, and `MAX_SEV_RULE`; set
   `PROVISIONAL = false`; update `SCORING_SOURCE`.
4. `npm run verify` (the manuscript's placeholder-number tests skip themselves once
   `PROVISIONAL` is false), then deploy the functions:
   `npx supabase functions deploy evaluate-checkin submit-support-request`.
   Requests saved earlier keep the rule set they were scored with (N-06).
5. Also ask the raters which runs first, the gray zone or the guardrail floors
   (`docs/raters/gray-zone-and-floors.md`, Phase 11 decision 4). `saw.js` stays unchanged until
   they decide.

## 6. After every staging deploy — staging quick checks

Run after every redeploy of `https://hingaweb-staging.vercel.app` and after every change to the
Supabase settings of hingaweb-staging. The check only reads: it never changes a setting, signs in,
or writes a row.

1. Make a Supabase access token at <https://supabase.com/dashboard/account/tokens> (**Generate new
   token**). Never paste it into chat, a file or a commit. Revoke it there when you no longer need
   it.
2. In a terminal at the repository root, run `npm run check:staging`. Paste the token at the prompt
   (nothing shows while you type) and press Enter. Or set `$env:SUPABASE_ACCESS_TOKEN` first and
   clear it afterwards with `Remove-Item Env:SUPABASE_ACCESS_TOKEN`.
3. Every line must say PASS. **Part 1** reads the auth settings of hingaweb-staging and fails if:
   - the Site URL or a redirect URL is a local address (`localhost`, `127.0.0.1`) or not the
     staging address;
   - the email code is not 6 digits valid for 600 seconds;
   - the "Magic link" or "Confirm signup" email lacks `{{ .Token }}` (the code) or holds
     `{{ .ConfirmationURL }}` (a sign-in link);
   - custom SMTP is off, so the emails would go out through Supabase's built-in sender.

   **Part 2** checks the public pages (12 checks): the security headers, the served JavaScript
   (the staging project, the publishable key and no secret key, no local address, the demo
   hotlines), the landing page, the hotlines with the network blocked, the staff login page, and
   Content Security Policy errors.

4. A FAIL in part 1: correct the setting (`docs/deploy/supabase-dashboard-steps.md`, sections 1
   to 4) and run the check again. A FAIL in part 2: do not use the deployment for tests, and raise
   it in `docs/questions.md`.

The INFO lines show the rate limits and the minimum password length next to the values in the
dashboard steps. They do not fail the check.

## 7. Going live (production deployment)

Vercel runs `npm run build:vercel`. Preview deployments build normally. **Production runs
`build:pilot`**, which refuses to build until every placeholder is filled, `PROVISIONAL` is false,
`CHECKIN_ITEMS_STATUS` is `'final'`, and `ASSENT_COPY_STATUS` is `'final'`. See the Phase 10
pilot checklist.

The build cannot check the rest. Before the first student signs in:

- **Sign-in email (Phase 12).** Students sign in with a 6-digit code sent by email.
  - Authentication → URL Configuration: **Site URL** the pilot address, and **Redirect URLs** that
    address followed by `/**`, and no other (never a `localhost` address).
  - Supabase → Authentication → Emails → **SMTP settings**: connect a custom email provider. The
    built-in sender only reaches the project team, about 2 emails an hour. Save it before the
    templates: on the free plan, Supabase refuses template changes while the built-in sender is on.
  - **Email templates:** "Magic link" (log in) uses `supabase/templates/login-code.html`, and
    "Confirm signup" uses `supabase/templates/signup-code.html`. Both have the subject "Your
    HingaWeb code".
  - Authentication → Providers → Email: **Email OTP length** 6 and **Email OTP expiration** 600
    seconds (10 minutes; the screens and the journal say so).
  - Rate limits: the hosted default lets one address request a code every 60 seconds. Raise the
    hourly email limit to fit a whole class signing in, and the two per-IP sign-in limits to 300
    (`docs/deploy/supabase-dashboard-steps.md`, section 6).
  - The quick checks (section 6) check these settings on hingaweb-staging only. On the pilot
    project, check each one by hand.
- **Placeholders.** `docs/placeholders.md` lists what is left (27 on 2026-12-06), most of them
  waiting for the guidance office's December 16 answers: office hours and holidays, hotlines, the
  IPBM and external professional, and the first two crisis protocol steps.
- **Crisis items.** The three items are `v1-draft`. When the office agrees the wording, the
  administrator publishes the final set on **Reference data** and retires the drafts.
- **Resources (Phase 15).** The guidance office approves each resource on its **Resources** screen.
  The administrator cannot publish. Check that the library students see is the office's choice.
- **Resource library (24 December 2026).** The team writes the guides (`src/content/resource-library.js`
  for the titles and summaries, `scripts/resource-library.js` for the area tags); the guidance office
  only approves them. Load them as drafts with `node scripts/load-library.js`. It prints the SQL; the
  database owner runs it, for example in the Supabase SQL editor. It adds each guide as a draft, skips
  any link already stored, and publishes nothing. On the local stack, `node scripts/load-library.js --local`
  does the same. Each guide then waits on the office's **Resources** screen until it is approved.
  After changing any tags, run `npm run check:library`: every guide must reach the top 3 for some
  rating profile, and every top 3 must hold a guide on the profile's highest-rated area.

## 8. End of the pilot (2.1.6.2.5)

**Why the whole project is deleted, not the rows.** The data cannot be removed row by row, by
design:

- Triggers refuse every DELETE on `staff_access_audit`, `crisis_events`, `triage_decisions` and
  `office_tags`, so the audit trail and the crisis record stay complete while the pilot runs
  (2.1.6.2.8).
- Foreign keys with `on delete restrict` then block deleting a student who has a request or a
  crisis event.

No screen and no role can lift these, so "securely deleted when the pilot ends" means deleting the
Supabase project itself.

Unless the school takes over the system:

1. Take a final backup only if the adviser asks for one for the study record.
2. Supabase → Project settings → **Delete project** (removes the database, auth users, and
   Supabase's own backups).
3. Delete every `.hwbak` file from the school folder, and the backup passphrase.
4. Vercel → project → Settings → **Delete project**. Remove the GitHub Actions secrets.
5. Fill in the deletion record below and keep it in the study log. Data-protection questions go to
   the person the school names: `[[SCHOOL:data_protection_officer]]`.

### Deletion record

| Step | Date | Done by | Witness |
|---|---|---|---|
| Final backup taken (or "not asked for") | | | |
| Supabase project deleted | | | |
| Every `.hwbak` file and the backup passphrase destroyed | | | |
| Vercel project deleted; GitHub Actions secrets removed | | | |
| Record given to the school's data protection officer | | | |

### Wording for the data agreement (draft for the team)

> When the pilot ends, the researchers delete the HingaWeb database by deleting the whole hosting
> project. This removes every record, every account, and the provider's own backups. They destroy
> every encrypted backup copy and its passphrase, and delete the website project. Records are not
> deleted one at a time, because the audit trail and the crisis record are kept unchangeable while
> the pilot runs. The researchers record the date of each step, with a witness named by the school,
> and give the record to the school's data protection officer.

The team still decides how many days after the pilot this happens, and who the witness is.
