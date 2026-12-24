# December 16 demo: run sheet

RMC guidance office, 16 December 2026, 1 PM. Allow 15 to 20 minutes for the demo, then the
questions. The site is <https://hingaweb-staging.vercel.app> (demo data only). The accounts are in
`docs/deploy/demo-accounts.md`; the staff passwords are only in `.staging-accounts.json`.

> No passwords and no real email addresses go in this file or on the shared screen. Type the
> test student's address yourself; do not show the inbox on the projector (show the code only).

## Before you start (10 minutes before)

- [ ] Two browser windows: an ordinary one for the student, a private (incognito) one for staff.
- [ ] Phone with the authenticator app (guidance.one and admin.one entries), charged.
- [ ] The test student's inbox open on your phone or a second screen (codes can land in spam).
- [ ] The fallback ready (section 4): open <http://localhost:5173> once, so you know it loads.
- [ ] The backup screenshots open in a file window: `docs/screenshots/demo-day/` (390 px and
      1440 px of every screen below).
- [ ] Staff are signed out after 15 minutes without activity: sign in as guidance just before step 8.

## 1. Screen order

The references are the manuscript's sections and figures (the route table in
`docs/plan/00-conventions.md`, section 7) and the panel's comments (`docs/CHANGES_DEC2026.md`).

| # | Screen | Point out | Answers |
| --- | --- | --- | --- |
| 1 | Home page `/` | The hotlines are on the first screen, with "not for emergencies"; no sign-in needed to read guides or find help. | Fig 7; public access (Tier 1) |
| 2 | Where to get help `/help` | The office, IPBM and outside professionals, with the 24/7 hotlines first. It still shows with no internet. The details are samples: the office's own wording comes next. | Fig 14, 2.1.5.1.8 |
| 3 | Student log in `/login` | No password: a 6-digit code by email. "Send a new code" waits 60 seconds and counts down. | Fig 9, 1.3.2.6; panel: resend countdown |
| 4 | Check-in `/check-in`: How are you feeling? | One question per screen with a labelled stepper. The first answer decides the path: Good or Very good takes the short path, nothing is scored. | Fig 11, 2.1.5.1.4; the new branching (office review) |
| 5 | Check-in: concerns, coping, stress | Pick **Low**: C1 to C3 (school, home, future), C4 coping, stress. The safety items are on every screen of both paths. | Fig 11, Rizalian Wellness Check items (office review) |
| 6 | Check-in: Safety step, note, review | The Safety step points to the safety items. The note is private. Review lists every answer with Edit; nothing is saved until **Save check-in**. | Panel: review before saving (Dec Phase 3) |
| 7 | "Would you like to send this to the guidance office?" | Offered only when an answer is high; the student can say Not now. | Fig 15 |
| 8 | Suggested for you `/resources` | Guides ranked to fit this check-in, no scores shown. The 24/7 hotlines sit on top, once. Only guides the guidance office approved reach students. | Fig 13, Table 8; panel: "recommendations must be coming from the guidance" |
| 9 | My Journal `/journal` | Locked: asks for its own emailed code, then stays open 10 minutes in this tab only. | 1.3.2.6; panel: journal code (Dec Phase 2) |
| 10 | Ask the guidance office `/request` → Request sent | The student sees exactly what the office will see before sending. Then "My requests" shows the request. | Fig 16, 2.1.5.1.6, 2.1.6.4.7 |
| 11 | Guidance: Support requests `/staff/queue` | Staff sign in with password + authenticator code. Each request has a priority band (P1, P2, P3, For Review). The list never shows the student's note. | Fig 19, Fig 20, Fig 21; Table 5, 2.1.6.2.6 |
| 12 | Guidance: request detail `/staff/requests/:id` | Opening the note is recorded. Status, contact attempts, follow-up date, office tag with the office's own meanings. **Timeline** lists each action with who and when, never the student's text. | Fig 23, Fig 25; panel: monitoring (Dec Phase 5) |
| 13 | Crisis: student ticks a safety item → staff crisis channel | The student sees "Help is available right now" and the hotlines at once. Within seconds the queue says "A new crisis event was raised"; Acknowledge, then Mark resolved. The alert is on screen only (team decision 9 December). | Fig 18, Fig 24, protocol steps (office review) |
| 14 | Administrator: Resource library `/admin/resources` → Add resource | The administrator adds and tags a guide, saved as a draft. The administrator cannot publish. | Fig 31, Fig 32 |
| 15 | Guidance: Resources `/staff/resources` → Approve and publish | The office approves it; it appears on the public Guides page with the office as approver. | 2.1.5.3.3; panel: recommendations from guidance |
| 16 | (if time) Administrator: Accounts, Consent, Audit | Roles are separate: the administrator never sees requests, notes or crisis events. | Figs 27 to 29, Fig 33 |

Suggested timing: screens 1 to 3, 3 minutes; 4 to 10, 7 minutes; 11 to 13, 5 minutes; 14 to 16,
3 minutes. Resolve every crisis event you raise; the demo data cannot be loaded twice.

## 2. What to say about the placeholder text

"Some names, numbers, hours and question wordings on screen are samples or drafts. They are marked
'(sample, not a real contact)' or 'draft'. They are there so you can see how the screen works.
Before any student uses HingaWeb, each one is replaced with your office's own wording. That is what
we want to agree with you today. The 24/7 hotlines (NCMH, 911) are real public numbers."

The pilot version of the app refuses to build while any of these is still a sample or a draft,
so nothing unapproved can reach a student by mistake.

## 3. Questions for the guidance office

- [ ] **Check-in question wording**: "How are you feeling?", C1 school work, C2 home, family or
      money, C3 future, C4 coping, stress (`docs/checkin-questions-for-review.md`).
- [ ] **The new branching**: Good or Very good takes the short path (no score, no support offer);
      Very low, Low or Okay takes the longer path. The safety items are on every screen of both
      paths, and the Safety step is on the longer path. Is that right, or do you want the Safety
      step on the short path too?
- [ ] **The three crisis items**: wording, and whether three is the right number.
- [ ] **Hotline numbers** the office wants listed (beyond NCMH and 911).
- [ ] **Office hours**, room, and the office's contact details.
- [ ] **IPBM and outside professionals**: names, how to reach them, what to say about cost.
- [ ] **The first two crisis protocol steps** (what the office does first when an alert comes).
- [ ] **The school holiday calendar** (no follow-up dates fall on holidays).
- [ ] **Where the encrypted backups should be stored**, and who keeps the passphrase.
- [ ] **Crisis alerts**: is an on-screen alert on the crisis channel enough, or does the office
      also want an email alert?
- [ ] **Parental consent after the study**: is it still needed for routine use?
- [ ] **The two raters** for the scoring session: who are they, and when?
- [ ] **Office tag meanings** (Green, Yellow, Red): is the wording on screen yours?

## 4. Fallback: the local copy on this laptop

Use it if staging or its email fails during the demo. It runs entirely on this laptop: the same
app in demo mode, with its own sample data, and a local inbox that catches every code.

**What is already running** (set up on the morning of 16 December):

- the local Supabase stack (Docker), with the demo data and both staff authenticators loaded;
- the local Edge Functions (`npx supabase functions serve`): the check-in score, the guide
  ranking and the support request need them;
- the app in demo mode at <http://localhost:5173>;
- the local inbox (Mailpit) at <http://127.0.0.1:54324>.

Leave those terminal windows open. Checked on the morning of 16 December: a student signs in with
a code from Mailpit, saves a check-in, sends a request, sees "Suggested for you" and opens the
journal; guidance and the administrator sign in and reach their first screen.

**Switch during the demo (under a minute):**

1. Say: "I will switch to the copy on this laptop; it is the same app with sample data."
2. Open <http://localhost:5173> in the ordinary window (student) and in the private window (staff).
3. **Student:** log in as `student.full@example.test` (Ana Reyes, who already has six weeks of
   check-ins, so My Trends and My Journal have content). Press **Send me a code**, open
   <http://127.0.0.1:54324>, open the newest "Your HingaWeb code", and type the code.
4. **Staff:** `guidance.one@example.test` or `admin.one@example.test` with the local password in
   `docs/demo.md` (section 2, "Signing in"). On the code screen, the local copy shows the current
   code in a box: type it in.
5. Carry on from the same step of the screen order.

**If the laptop was restarted** (open PowerShell in the repo folder):

1. Start Docker Desktop and wait until it says it is running.
2. `npx supabase start` (about a minute).
3. In a second window: `npx supabase functions serve`, and leave it open.
4. In a third window: `npx vite --mode demo`, and leave it open.
5. If a sign-in says the account does not exist, or the staff code box's code is refused, reload
   the demo data: `npx supabase db reset`, then `node scripts/demo-seed.js` (about two minutes;
   this resets the local copy only, never staging).

**If the internet is down completely:** the local copy still works (it needs no internet). If
the laptop fails too, show the screenshots in `docs/screenshots/demo-day/`.
