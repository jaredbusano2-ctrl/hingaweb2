# Open questions for the team

Write one question per heading. Include the phase, the file, and what you would need to know.

## Phase 04 · e2e/phase-04/assent.spec.js line 8–11 · the `test.skip` line fails lint and crashes Playwright

The spec is copied exactly from the plan:

```js
test.skip(
  ({ browserName }, testInfo) => testInfo.project.name !== 'desktop',
  'changes seed data; runs once',
);
```

Two problems with the pinned versions (eslint 10.12.0, @playwright/test 1.64.0):

1. `npm run verify` fails at lint: `9:6 error 'browserName' is defined but never used (no-unused-vars)`.
   `eslint.config.js` lints `e2e/**` with the recommended rules.
2. Playwright passes only fixtures to a file-level `test.skip(callback)`, not `testInfo`, so every test
   in the file fails with `TypeError: Cannot read properties of undefined (reading 'project')`
   (2 failed, 8 not run) before any app code runs.

The plan allows changing only selectors or waits in a spec, so this was not changed. Proposed one-line fix
that keeps the intent (run once, on the desktop project only) and passes lint:

```js
test.skip(({ isMobile }) => isMobile, 'changes seed data; runs once');
```

(`isMobile` is a built-in fixture: false for `Desktop Chrome`, true for `Pixel 7`.) What we need to know:
may this line be replaced?

## Phase 04 · acceptance check 3 · placeholder count includes the test file

`docs/placeholders.md` lists 32 `TEAM:CEB` and 32 `TEAM:TL` entries from `src/copy/ceb.js` and
`src/copy/tl.js`, as expected, plus 4 more from `src/features/assent/assent.test.jsx` (literal
placeholder strings in assertions), because `check-placeholders.js` scans all of `src/`. Totals are
therefore 33 CEB and 35 TL. Is check 3 meant to count only `ceb.js` and `tl.js`?

**Resolved (both questions above):** fixed by `05-checkin-crisis.md` Step 0 (replaces
`e2e/phase-04/assent.spec.js`) and Step 0b (`scripts/check-placeholders.js` skips test files),
applied early on the Phase 04 branch.

## Phase 06 · e2e/phase-06/trends-resources.spec.js line 43–44 · missing wait after sign-in

Test "opening a guide records a private view" calls `studentLogin()` (which only clicks "Log in")
and then immediately `page.goto('/resources')`. The full-page navigation abandons the sign-in
before the session is saved, so the guard sends the page to `/login` and the test times out
waiting for the `resource_views` POST (1 failed; the next serial test did not run).

Reproduced outside the spec on the same build: without waiting → ends on `/login`; after waiting
for `/check-in` first → ends on `/resources` and the `resource_views` insert returns 201. The app
behaves correctly; the spec has a race.

Proposed change (a wait only, as the plan allows; expected results unchanged), after line 43:

```js
await expect(page).toHaveURL(/\/check-in$/);
```

What we need to know: may this line be added?

**Applied (user's standing rule for Phases 06–08: waits and selectors only):** the wait above was
added after line 43, and the same wait was added in the third test, "trends show six charts…"
(after `studentLogin`, before `page.goto('/trends')`), which had the same race (its failure
snapshot showed the `/login` page). Expected results unchanged. `e2e/phase-06`: 3 passed on desktop,
3 skipped on mobile.

## Phase 06 · acceptance check 11 · arrow keys do nothing in the range and topic controls

Check 11 says: "arrow keys in the range and topic controls". Both controls are the Phase 02
`src/components/ui/SegmentedControl.jsx`, copied exactly from the plan. It renders each option as a
`<button role="radio">` with an `onClick` only: there is no `onKeyDown`, and every option is its own
Tab stop (`tabIndex` 0). Measured on `/trends` and `/resources` at 390 px: focus "Last 30 days" /
"All", press ArrowRight → nothing changes (selection and focus stay on the first option).

The controls are still usable by keyboard (Tab to an option, Enter or Space selects it, with a
visible focus ring on every option), but they do not follow the radio-group arrow-key pattern that
check 11 expects and that `ScaleButtons` (00 §8.6, "arrow-key navigation") already implements.
00 §8.6 lists `SegmentedControl` only as "radio group", so the plan disagrees with itself here.

This is not a timing issue, so it was not changed. What we need to know: should `SegmentedControl`
get the same arrow-key handling as `ScaleButtons` (roving tabindex; Left/Up and Right/Down move and
select; Home/End), which would also change the Fig 10 language switch and the `/guides` filter? Or
is Tab + Enter/Space acceptable and check 11 should drop "arrow keys"?

**Team decision (10 Oct 2026), answering the question above — change to a Phase 02 file:**
`src/components/ui/SegmentedControl.jsx` now uses a roving tabindex with focus-only arrows:

- the group is one Tab stop (the selected option has `tabIndex` 0, the others -1; if nothing is
  selected, the first option has 0);
- Left/Up and Right/Down move focus to the previous/next option (wrapping); Home/End go to the
  first/last. Arrow keys only move focus; they never call `onChange`;
- Enter or Space (native button behaviour) and click on the focused option call `onChange`, as before.

Reason: Phase 08 uses this component for the request status control, where every change is saved
and audited, so selection must never happen just by moving focus. This intentionally differs from
`ScaleButtons`, where arrows select. Four tests were added to `src/components/ui/primitives.test.jsx`
(one Tab stop; arrows move focus without `onChange`; Home/End; Enter/Space select); no existing test
changed. Affects `/trends` (range), `/resources` (topic), `/guides` (area filter), `/welcome` and
`/crisis` (language switch). Re-checked: `npm run verify` (190 tests), e2e phases 02–06 (58 passed,
14 skipped), Phase 06 check 11 and Phase 04 check 10.

## Phase 07 · e2e/phase-07/request.spec.js · wait added after sign-in (standing rule)

Test "a failed send keeps the note and says nothing was sent (Fig 17)" had the same race as Phase 06:
`studentLogin()` then an immediate `page.goto('/request')`; the failure snapshot showed the `/login`
page ("Welcome back"). Added `await expect(page).toHaveURL(/\/check-in$/);` after `studentLogin()`.
Expected results unchanged. `e2e/phase-07`: 3 passed on desktop, 3 skipped on mobile.

## Phase 07 · RequestPage.jsx · observation, no change made: button focus order on mobile

The form's buttons are in DOM order "Cancel", "Send request" inside
`flex flex-col-reverse … sm:flex-row`. On desktop they show left-to-right in DOM order, so Tab
order matches. Below 640 px, `flex-col-reverse` shows "Send request" above "Cancel", but Tab still
reaches "Cancel" first, so the focus order does not match the visual order on phones (WCAG 2.4.3).
Acceptance check 12 (select → note → checkbox → buttons) still passes, so nothing was changed.
Question for the team: should the DOM order be "Send request", "Cancel" with a desktop-only
`sm:flex-row-reverse`, or is the current order intended?

## Phase 07 · note: specs depend on a fresh seed (full-suite runs)

Run the plan's way (`db reset` + `dev-enrol-totp.js`, then `npm run test:e2e -- e2e/phase-07`),
Phase 07 passes 3/3. In a single run of the whole suite (02–07), the Phase 05/06 specs first add
check-ins for `student.full`, so Phase 07's "with no check-in yet…" correctly sees a latest check-in
and fails; the other two Phase 07 tests then do not run (serial). Not an app or timing issue; no
change made. For regression runs, reset before each phase's specs (or run phase by phase).

## Phase 08 · live crisis alert never reaches guidance after the second factor (app bug, not a race)

`e2e/phase-08/guidance.spec.js` › "a crisis tick reaches an open dashboard at once…" fails: the
student's crisis event is saved (201, "The guidance office has been told."), but the guidance page
never shows "A new crisis event was raised." (also with the Realtime container healthy first).

Diagnosis (measured):

- Database side is correct: `crisis_events` is in `supabase_realtime`; policy
  `crisis_events_select_guidance` uses `is_guidance()` (requires aal2). A Node probe signed in as
  guidance at aal2, with that token given to Realtime, received the INSERT in 421 ms.
- The browser joins `realtime:guidance-crisis-events` with an **aal1** token (captured `phx_join`
  frame, decoded: `aal=aal1`) although the page is already on `/staff/queue` after
  `/staff/verify`. RLS then filters every event, so nothing arrives. The join itself replies "ok".
- Cause: supabase-js 2.117.3 (`SupabaseClient._handleTokenChanged`) passes a new token to Realtime
  only on `SIGNED_IN`, `TOKEN_REFRESHED`, or `INITIAL_SESSION`. `mfa.challengeAndVerify` emits
  `MFA_CHALLENGE_VERIFIED`, which it ignores. `completeStaffSignIn` reloads the account but does
  not refresh the Supabase session, so Realtime keeps the aal1 token from the password step until
  a page reload or the hourly token refresh. (Plan 02 §3.7 says "session refreshed" on success.)
- Effect today: after signing in, the alert and the live Crisis count do not update until the
  60-second poll (count only) or a reload. 2.1.6.1.6 / P08-D14 ("at once") is not met.

Two possible fixes (not applied; app code, not a spec wait):

1. `src/features/auth/StaffVerifyPage.jsx` and `StaffSetupPage.jsx`: after a successful
   `challengeAndVerify`, `await supabase.auth.refreshSession()` before `completeStaffSignIn()`.
   This emits `TOKEN_REFRESHED`, so supabase-js gives Realtime the aal2 token. Matches 02 §3.7
   "session refreshed". (Phase 02 files.)
2. `src/features/guidance/crisisFeed.js`: before `.subscribe()`, read the current session and call
   `supabase.realtime.setAuth(session.access_token)`. Local to Phase 08, but other future Realtime
   users would need the same.
   What we need to know: which fix (1 recommended), and may it be applied?

**Team decision (10 Oct 2026), answering the question above — change to a Phase 02 file (option 1,
in one place):** `src/features/auth/completeStaffSignIn.js` now calls
`await supabase.auth.refreshSession()` after `setLastActivity` and `timeoutFlag.clear()`, before
`refresh()` and `navigate()`. Reason: supabase-js 2.117.3 does not pass the aal2 token to Realtime
after MFA verify (`MFA_CHALLENGE_VERIFIED` is not handled), so the guidance crisis subscription
joined at aal1 and RLS filtered every event. Refreshing emits `TOKEN_REFRESHED`, which updates
Realtime. If the refresh returns an error (or throws), sign-in continues anyway: the second factor
already succeeded and the 60-second poll still covers the crisis count. Both `/staff/verify` and
`/staff/setup` use this function; `StaffVerifyPage.jsx` and `StaffSetupPage.jsx` are unchanged.
New test `src/features/auth/completeStaffSignIn.test.js` (3 tests: refresh happens before
navigating; an error result still navigates; a thrown error still navigates). No existing test changed.

## Polish before defense

1. **Phase 07 · `RequestPage.jsx` button order on phones** (see the Phase 07 observation above):
   below 640 px "Send request" shows above "Cancel" but Tab reaches "Cancel" first (WCAG 2.4.3).
   Team decision: leave as is for now; fix before the defense. **Done in UI polish item 3.**

## Phase 09 · local `SITE_URL` for the invitation e2e (environment only, no code change)

`e2e/phase-09/admin.spec.js` › "accounts: lists staff and invites a new guidance account" failed
only because the invitation link redirected to `http://localhost:5173/staff/setup` (the
`admin-accounts` default `SITE_URL`), while Playwright serves the app on `http://localhost:4173`:
`page.goto: net::ERR_CONNECTION_REFUSED … redirect_to=http://localhost:5173/staff/setup`.
As agreed in advance, `SITE_URL=http://localhost:4173` was added to `supabase/functions/.env`
(git-ignored, local only) and the functions server restarted. No code or spec change.
Note: with this line, invitations sent while using `npm run dev` (port 5173) will point at 4173;
remove or change the line for manual testing on the dev server. Hosted: 09 Step 12 sets
`SITE_URL` to the production domain.

## Phase 09 · e2e/phase-09/admin.spec.js · selector fixed (standing rule)

Test "resources: a published resource appears on the public guides page" failed with a Playwright
strict-mode violation: on `/guides`, `getByText('E2E published guide')` matched both the card's
`<h3>` and the screen-reader text inside its "Read guide … (opens in a new tab)" link. The app was
correct (the published guide was on the page). Selector changed to
`p.getByRole('heading', { name: 'E2E published guide' })`; the test still expects it to be visible.
`e2e/phase-09`: 6 passed on desktop, 6 skipped on mobile.

## Phase 09 (found while checking) · staff sign-in navigates home twice; a fast click elsewhere is undone

Measured in Chromium on a production build (`nav-trace`, admin.one): after "Verify",
`/admin/accounts` at 1395 ms → user clicks "Consent" → `/admin/consent` at 1483 ms →
**`/admin/accounts` again at 1624 ms**, and the user stays there. No full page reload happens; both
are client-side navigations. Same pattern for guidance (`/staff/queue`).

Cause: two things send the staff member home after the second factor:

1. `RequireStaffSession` on `/staff/verify` (and `/staff/setup`) renders
   `<Navigate to={homePathFor(...)} />` as soon as `AuthProvider` sees aal2 (from the
   `MFA_CHALLENGE_VERIFIED` / `TOKEN_REFRESHED` events), and
2. `completeStaffSignIn()` then finishes `refreshSession()` + `refresh()` and calls
   `navigate(home, { replace: true })` regardless of where the user is now.
   In the Phase 02 code both fired at almost the same moment, so the gap was tiny; the Phase 08
   `refreshSession()` (team decision above) widened it to about 0.2 s. No Phase 02–09 spec clicks
   that fast, so all specs pass; it would surprise a quick user and it blocks a scripted check run.

Proposed fix (not applied; change to `src/features/auth/completeStaffSignIn.js` only, the same file
as the Phase 08 decision): navigate only if the browser is still on the sign-in step, e.g.
`if (['/staff/verify', '/staff/setup'].includes(window.location.pathname)) navigate(...)`,
plus one unit test that it does not navigate when the path has already changed. The aal2 refresh
for Realtime stays as it is. What we need to know: may this be applied?

**Team decision (10 Oct 2026), answering the question above — `completeStaffSignIn.js` only:**
navigate home only while the browser is still on the sign-in step (`/staff/verify` or
`/staff/setup`). `setLastActivity`, `timeoutFlag.clear()` and `refreshSession()` stay where they were.
Implementation note: the function records `window.location.pathname` when it starts and navigates
only if the path is unchanged after `refresh()`. Both callers are the `/staff/verify` and
`/staff/setup` pages, so in the app this is exactly "still on /staff/verify or /staff/setup". A
literal `['/staff/verify', '/staff/setup'].includes(window.location.pathname)` check was tried
first and broke four tests, including the plan's own `StaffVerifyPage.test.jsx` ("on success … goes
to the queue"): those tests render with `MemoryRouter`, where `window.location` stays at `/`. The
unchanged-path check keeps every existing test expectation as it was. New unit test in
`completeStaffSignIn.test.js`: from each sign-in step it navigates when the path is unchanged and
does not navigate when the path changed before it finished (291 tests).

## UI polish

Branch `ui-polish` (from `main`). One commit per item; each checked with `npm run verify`, the
affected phase's e2e (after `db reset` + `dev-enrol-totp`), and screenshots at 390, 768 and 1280 px
(kept outside the repository, in `C:\Users\Modern15\hingaweb2-screenshots\ui-polish\`).

1. **ScaleButtons — 5 columns at every width.** `src/components/ui/ScaleButtons.jsx`: grid is
   `grid-cols-5` at all widths (was one column below 640 px); answers may wrap to two lines
   (`leading-tight`, `py-1`); 13 px text and `px-1` below 640 px, 14 px and `px-2` from 640 px; min
   height still 44 px; radio-group keyboard behaviour unchanged. At 390 px each answer is 58×44 px.
   **Limitation:** "Somewhat" is 65–67 px wide at the 13 px minimum (00 §8.2), wider than a column
   at 390 px, so it cannot stay on one line. `hyphens-auto` breaks it as "Some-/what" where the
   browser has English hyphenation (Chrome on Android, Safari iOS, Firefox, Chrome on macOS);
   elsewhere `overflow-wrap:anywhere` breaks it without a hyphen ("Somew/hat", seen in the headless
   test browser). Nothing is clipped. Team may prefer to reword the scale label at co-design.
2. **AppHeader — full nav from lg (1024 px).** `src/components/layout/AppHeader.jsx`: the nav, the
   right-hand extras, the "Menu" button and its sheet now switch at `lg` instead of `md` (page padding
   `md:px-6` unchanged). Measured header height (one row = 61 px): public, student, guidance and admin
   are 61 px at 390, 768, 1024 and 1280 px, except admin at 1024 px (below). Before: admin 114 px and
   student 66 px at 768 px (wrapped). e2e phase-02 28/28, phase-03 16/16.
   **Found, not changed (pre-existing, needs a decision):** between 1024 px and about 1150 px the
   admin header (chip "ADMIN CONSOLE" + five nav items + display name) does not fit, and nav labels
   break mid-word ("Accoun/ts", "Conse/nt"); it fits from about 1180 px. This was already so before
   item 2 (the full nav showed from 768 px). Options: hide the "ADMIN CONSOLE" chip below `xl`, or
   keep the admin "Menu" sheet below `xl`. Screenshots: `02-header/admin-header-crop-1024.png`,
   `-1100.png`, `-1180.png`.
   **Unit test timeout (separate commit):** `src/features/auth/RegisterPage.test.jsx` › "signs up
   with exactly the student metadata…" types ~80 characters key by key and takes ~3.5 s here; under
   load it hit Vitest's 5 s default and failed 2 of ~10 runs ("Test timed out in 5000ms"). Given a
   15 s per-test timeout; its steps and assertions are unchanged. Not caused by the UI items (jsdom
   ignores CSS breakpoints; RegisterPage does not use ScaleButtons).
3. **Button rows: DOM order = screen order.** Every `flex-col-reverse` button row (11 rows in 7 files)
   now lists the primary button first in the DOM and uses `flex flex-col … sm:flex-row …`:
   `src/features/admin/AccountsPage.jsx` (3: change role, deactivate/reactivate, create staff account),
   `src/features/admin/ConsentPage.jsx` (2: record consent, record withdrawal),
   `src/features/admin/ReferencePage.jsx` (2: add agreed item, retire item),
   `src/features/admin/ResourceEditPage.jsx` (1: delete resource),
   `src/features/assent/AssentPage.jsx` (Continue / Not now),
   `src/features/checkin/CheckInPage.jsx` (Save check-in / Cancel and return),
   `src/features/requests/RequestPage.jsx` (Send request / Cancel). Buttons, props and copy unchanged.
   At 390 px the look is unchanged (primary on top). **Desktop change:** from 640 px the primary
   button is now first (left) instead of last, because a DOM order can only match one visual order;
   keeping the old desktop look with `sm:flex-row-reverse` would just move the Tab mismatch to
   desktop. Measured: Tab order matches screen order at 390 and 1280 px on `/welcome`, `/check-in`,
   `/request`, the create-staff and deactivate dialogs. e2e 04, 05, 07, 09 pass. This resolves the
   Phase 07 "polish before defense" item.
4. **HotlineList `variant`.** `src/features/public/HotlineList.jsx` takes `variant` (`'primary'`
   default, `'outline'`; any other value falls back to primary) for the "Call …" buttons. `outline`
   is used only in `src/features/public/NeedHelpCard.jsx` (landing page) and
   `src/features/public/HelpPage.jsx`. `RequestPage.jsx` and `RequestSentPage.jsx` keep the default
   primary style; the crisis screen does not use `HotlineList` (its own rows are unchanged). Existing
   `outline` button tokens only (surface background, ink border and text). e2e 03 16/16, 07 3/3.
5. **ResourceCard — "Free access" removed.** `src/features/public/ResourceCard.jsx`: the "Free access"
   line is gone; the card footer keeps the "Read guide" link on the right (`justify-end`). Copy key
   `public.guides.freeAccess` removed from `src/copy/en/public.js` (it was used nowhere else). No unit
   test or e2e spec checked that text, so no test changed. Affects `/`, `/guides`, `/resources`.
   e2e 03 16/16, 06 3/3.
6. **PortalLayout — one "STAFF PORTAL".** `src/components/layout/PortalLayout.jsx`: the duplicate
   label beside the logo (shown from 640 px) is removed; the pill with the lock icon stays (copy key
   `staff.portal.label` still used there). Applies to `/staff/login`, `/staff/verify`, `/staff/setup`.
   No test referenced the label. e2e 02 28/28.
7. **Table — each row its own card below md.** `src/components/ui/Table.jsx`: below 768 px the outer
   box has no border/background, `<tbody>` is a column with a 12 px gap, and each row is a card
   (`bg-surface`, `rounded-card`, `border-line`, `px-4 py-3`). From `md` it is the previous table
   (one bordered card, rows separated by lines, header row shown). Used by the queue, crisis channel
   (resolved list), trends table, and the accounts, consent, reference, resource library and audit
   screens. Measured at 390 px: tables are still exposed as tables with rows and cells
   (`getByRole('table', { name })`), axe 0 violations on the queue, accounts, consent and reference
   screens. e2e 06 3/3, 08 6/6, 09 6/6.
   **Spec timing fix (separate commit, standing rule):** `e2e/phase-09/admin.spec.js` › "reference
   data: … a retired one disappears" failed once: after "Add item", the page already shows "Saved.",
   so the wait for "Saved." after "Retire item" could pass before the retire was stored, and the
   student page reloaded too early. Added a wait for the item's "Retire" button to disappear before
   the reload. Expected results unchanged. Pre-existing race, not caused by the table change.
8. **Queue Notes markers as chips.** `src/features/guidance/QueuePage.jsx`: each Notes marker ("Has
   another open request", "Follow-up overdue", "No first contact in 3 school days") is a default
   (blush) `Chip` instead of bold text, in a wrapping row (right-aligned on phone cards, left in the
   desktop table). Long markers wrap to two lines inside the chip in the desktop column (kept, so the
   other columns are not squeezed). Same text, so `queue.test.jsx` is unchanged. e2e 08 6/6.
9. **Check-in Save bar sticky on phones.** `src/features/checkin/CheckInPage.jsx`: below 768 px the
   "Answer questions 1 to 6 to save. The note is optional." line (while incomplete) and the Save /
   Cancel row sit in one bar with `sticky bottom-0`, `bg-surface`, a top `border-line`, full screen
   width (`-mx-4`). From 768 px it is the previous static row. `position: sticky` (not fixed) keeps
   the bar's own place after the last card, so at the end of the page it never covers a field
   (measured at 390 px: bar top 486, safety box bottom 462). `src/index.css`: below 768 px, while the
   bar is on the page, `html { scroll-padding-bottom: 11rem }`, so a control focused with Tab is
   scrolled clear of the bar. Without it, Tab put two answer buttons and three crisis-item
   checkboxes completely behind the bar; with it, none (13 stops checked). No new colours.
   **Note for review:** on a 390×844 phone the bar is 165 px tall with the hint and 129 px without
   (Save stacked above Cancel). If that feels heavy, Save and Cancel could share one row in the bar.
   e2e 05 6/6. Screenshot `09-sticky-save/student-check-in-390-scrolled-viewport.png` shows it
   mid-scroll.
10. **Landing hero waves.** `src/features/public/LandingPage.jsx`: one inline SVG (three calm wave
    lines, like the logo) at the end of the hero text column, `aria-hidden="true"`,
    `focusable="false"`, no text, no image file. Strokes use tokens only:
    `var(--color-blush-strong)`, `var(--color-line)`, `var(--color-ink)`. Width up to 420 px, scales
    down on phones. Landing stays in the main bundle; check:bundle OK (+~0.5 KB). e2e 03 16/16 (axe on
    `/` included).

## Demo mode (team decision, branch `demo-mode`)

**Decision (team):** a demo mode with sample data is allowed for local demos and screenshots only.
For the demo file `src/content/demo-content.js` **only**, it overrides must-never 11 (and the
matching rule 6 in 00 Section 1): that file holds two real public hotlines (NCMH Crisis Hotline,
National Emergency Hotline 911), sample office hours, a sample room, and sample office numbers. The
sample crisis items and protocol step exist only in `scripts/demo-seed.js`, which writes to the
LOCAL database only. Everything fictional ends with "(sample)". `src/copy/ceb.js` and `tl.js` are
untouched. The `[[...]]` placeholders in `site.js` and `directory.js` are unchanged and still listed
by `check:placeholders`.

- **Switch:** `import.meta.env.VITE_DEMO_CONTENT === 'true'`. Vite replaces this with a constant, so
  with the flag off the demo module is unused and left out of the bundle. Checked: after a normal
  `vite build`, `grep -rl "(sample)" dist` and `grep -rl NCMH dist` find nothing.
- **Safety:** `check-placeholders.js --strict` (`build:pilot`) fails if `VITE_DEMO_CONTENT` is
  `"true"` in the environment or in any root `.env*` file. Checked both cases.
- **Demo seed:** `scripts/demo-seed.js` refuses unless `.env.local` `VITE_SUPABASE_URL` is
  `127.0.0.1` or `localhost` (checked with a hosted-style URL: refused). It applies through
  `docker exec … psql` (no new packages) and never touches `supabase/seed.sql` or migrations. Scores
  and bands come from `saw.js` + `scoring-config.js`. Office tag values are read from
  `src/config/vocabulary.js`, so the script itself holds no colour words. Only the check-in stamp
  trigger is turned off (for the backdated rows) and it is turned on again in the same run.
- **Note:** requests, audit rows, and crisis events are stamped by the database at seed time, so the
  queue and audit trail all show the same minute; the "No first contact in 3 school days" marker
  therefore does not appear in the demo data. Backdating them would mean turning off more stamp
  triggers, which was not asked for.
- How to use it: `docs/demo.md`.

## UI polish (students)

Branch `ui-students`. `ui-polish-2` does not exist, so items 1 to 3 were done. Every verify, e2e,
and screenshot run used `VITE_DEMO_CONTENT=false`, because `.env.local` currently turns demo mode
on (and Vitest reads `.env.local` too). Screenshots: `hingaweb2-screenshots/ui-students/`.

1. **No mid-word breaks in the answer buttons.** `ScaleButtons.jsx`: the buttons override the
   body's `overflow-wrap: anywhere` with `overflow-wrap: normal; word-break: normal` and keep
   `hyphens: auto` (`<html lang="en">`). Below `sm`: side padding 0 (was 4 px), grid gap 3 px
   (was 6 px), text 12 px (was 13 px); `CheckInPage.jsx` check-in question cards use 12 px padding
   below `sm` (was 20 px). Reducing padding, gap, and card padding alone was not enough: at 13 px
   "Somewhat" is 64.7 px wide (66.5 px when selected, semibold) and the widest a button can get at
   390 px with sensible card padding is about 62 px, so the text also drops to 12 px below `sm`.
   Measured at 390 px: button content 62 px, "Somewhat" 59.8 px (61.4 px selected): fits whole.
   At 360 px it cannot fit (56 px), so it relies on `hyphens: auto` ("Some-what"). **Note:** the
   headless Chromium used for screenshots on Windows has no hyphenation dictionary, so
   `crop-360-somewhat-selected.png` shows the word cut at the button edge instead of hyphenated;
   phone browsers (Android Chrome, iOS Safari) ship English hyphenation. Height stays 44 px. e2e 05
   6/6. One unrelated unit test (`request.test.jsx`, a 1 s `findBy`) timed out once under full-suite
   load; it passed alone 3/3 and on the next full verify, so no change was made.
2. **Only Save is sticky on phones.** `CheckInPage.jsx`: below `md` the sticky bar holds just the
   full-width "Save check-in" button (bar 73 px tall at 360 and 390 px). The "Answer questions 1 to
   6 to save. The note is optional." line sits in the normal page flow above it, and "Cancel and
   return" sits in the flow below it. The Save/Cancel wrapper is `display: contents` below `md`, so
   the bar's sticky area is still the whole page column; from `md` up the wrapper is the same single
   row as before (Save left, Cancel right). While the note textarea has focus the bar is not sticky
   (it returns to its own place after the safety box, off screen while typing), so it never sits
   above the phone keyboard. `index.css`: `scroll-padding-bottom` 11rem → 6rem to match the smaller
   bar. Checked with Tab at 360 and 390 px: no focused control ends up behind the bar. e2e 05 6/6.
3. **Primary button first: audit only, nothing to fix.** Checked every file with more than one
   button. Each action row and dialog footer already has the primary button first in the DOM, so it
   is on the left from `sm` up and on top on phones: AccountsPage (3 dialogs), ConsentPage (2),
   ReferencePage (2), ResourceEditPage (page row and delete dialog), AssentPage,
   WaitingForConsentPage, CheckInPage (save row, saved card), PromptDialog, RequestPage,
   RequestSentPage, ResourcesPage (no check-in yet), OfficeTagPage, CrisisChannelPage,
   RequestDetailPage (follow-up row), StaffVerifyPage, LandingPage hero. Rows with only outline
   buttons (RequestDetailPage tag/directory links) or one button have no primary to move. Not
   changed, **for review:** the public header and its phone menu show "Log in" (outline) before
   "Create account" (primary). That is navigation, not a form action, and the usual order for
   sign-in/sign-up; swapping it would change every public page. No code change, so no screenshots
   or e2e for this item.
4. **Focus and scroll on page change.** New `src/components/layout/RouteFocus.jsx`, mounted once in
   `App.jsx` inside the router (not in each page). When the path changes (not on the first load, not
   when the URL has a hash such as `/#how`, never on `/crisis`), it scrolls to the top and focuses
   `main h1`, adding `tabindex="-1"` and `data-route-focus` if needed. Lazy pages: it waits up to 5 s
   for the h1 to appear (MutationObserver). It never takes focus from a control inside the page that
   the person is already using. `index.css`: `[data-route-focus]:focus { outline: none }` (a heading,
   not a control), so mouse users see no outline; Tab after it shows the normal ring on the next
   control. Checked at 360/390/1280 px: after sign-in, after "Cancel and return", and after Enter on
   a nav link to a lazy page, focus is on the new h1 at `scrollY` 0; the landing `#how` link still
   jumps to its section. New `RouteFocus.test.jsx` (4 tests; no existing test changed). Full e2e
   02–09 passed.
5. **Tab titles.** New `src/lib/usePageTitle.js`: `document.title = "<h1 text> · HingaWeb"` (app
   name from `SITE.appName`), back to "HingaWeb" when the page closes. Each student and public screen
   passes the same copy key its h1 shows, including the alternate states (registration sent,
   reset-link sent, reset link expired / password changed, check-in saved, waiting for consent /
   consent withdrawn, assent and crisis in the chosen language). No new text. The landing page
   keeps "HingaWeb". Hooks sit before every early return. Checked in the browser: 20 screens, every
   title equals its h1 plus " · HingaWeb" (list in `05-tab-titles/titles.txt`). Staff screens are
   not part of this item and show "HingaWeb". New `usePageTitle.test.jsx` (1 test). e2e 02–07
   passed.
6. **Help link in the student header on phones.** `StudentLayout.jsx` passes a new `mobileAction`
   to `AppHeader.jsx`: a link to `/help` with a `LifeBuoy` icon (aria-hidden) and the existing
   `nav.public.needHelp` text ("Need help right now?"), blush background, ink text, 44×44 px minimum.
   It sits next to the Menu button below `lg` (the desktop nav already has "Where to get help").
   **The text does not fit at 360 px:** the header row has 328 px, the logo is 192 px and Menu 95 px.
   So below `sm` only the icon shows and the text is `sr-only` (it stays the link's accessible
   name); from `sm` to `lg` icon and text show on one line (192 px). To fit the 44 px icon at 360 px,
   the student header only, below `sm`, uses 12 px side padding (was 16) and an 8 px gap (was 16),
   and Menu's side padding is 8 px (was 12; still 87×44 px). Measured: no overflow at 360/390/768/
   1023 px, header height unchanged (61 px), visible focus ring on the link. Public, staff, and admin
   headers are unchanged. The link is outside the nav landmark, so the five nav items are unchanged.
   e2e 03, 05, 06, 07 passed.
7. **Check-in progress.** The one new copy key: `checkin.progress = '{answered} of 6 answered'`
   (`src/copy/en/checkin.js`). `CheckInPage.jsx` counts only the six questions (`CHECKIN_ITEMS`),
   never the note or the safety items, and shows no other number. Shown twice: under the lead at the
   top (plain text) and in the Save bar (`role="status"`, the one polite live region, so a screen
   reader hears each change once). In the bar the count shares the row with Save so the bar stays
   73 px (under 80 px): Save is first in the DOM, and on phones the row is reversed so the count is
   on the left and Save on the right; from `md` up Save is on the left, then the count, then Cancel
   at the far right. Checked: 0 → 2 (with a note typed, still 2) → 6. e2e 05 6/6.
8. **Question card icons.** `ScaleButtons.jsx` gets two optional props: `icon` (a lucide icon in a
   32 px blush square beside the question, aria-hidden) and `markAnswered` (a small `CircleCheck`,
   aria-hidden, ink, at the end of the question line once a value is chosen). The legend `<p>` keeps
   its id and text, so the radiogroup's name is unchanged. `CheckInPage.jsx` maps the icons:
   c1 school work `BookOpen`, c2 home and family `House`, c3 future `Compass`, c4 managing
   `HandHeart`, mood `Smile`, stress `Gauge`. Ink and blush tokens only. "Somewhat" still fits whole
   at 390 px (the icon sits beside the question text, not the buttons). e2e 05 6/6 (axe included).
9. **Unsaved check-in warning.** `CheckInPage.jsx`: while at least one question is answered or the
   note has text, and the check-in is not saved, a `beforeunload` listener calls `preventDefault()`
   (the browser's own prompt, no custom text). It is removed once saved (saving clears the draft) and
   while nothing is entered. In-app moves (React Router, including ticking a safety item to
   `/crisis` and coming back) never unload the page, so they never prompt; the draft stays in page
   memory as before (never browser storage). Checked in Chromium: reload with nothing = no prompt;
   reload with one answer = one `beforeunload` prompt; tick a safety item and come back = none;
   reload after save = none. New `unsavedWarning.test.jsx` (3 tests). Not visible in screenshots
   (the prompt is the browser's). e2e 05, 06, 07 passed.
10. **Focus the first field with an error.** New `src/lib/focusFirstError.js`: after a submit finds
    problems, on the next frame it focuses the first `[aria-invalid="true"]` in the form (set by
    `Field`) and scrolls it to the middle of the screen. Called from `/register`, `/login`,
    `/forgot-password`, and `/reset-password` when validation fails. No text changes; the existing
    error messages (role="alert") still show. **`/request`: not applicable, so nothing changed:**
    the request page has no field errors. "Send" stays disabled until a concern is chosen and the
    acknowledgement is ticked, so a submit can never find problems. Checked at 360/390/1280 px:
    empty register → "Full name", empty login and forgot-password → "School email address", each
    in view with the focus ring. New `focusFirstError.test.jsx` (3 tests). The helper calls
    `scrollIntoView` only when it exists (jsdom has none; the unchanged `RegisterPage.test.jsx`
    hit that). e2e 02 28/28.
11. **Focus after saving a check-in.** `CheckInPage.jsx` `SavedCard`: on mount, focus moves to the
    "Your check-in is saved" h1 (it already had `tabIndex={-1}`; now also `data-route-focus` so it
    shows no outline, like item 4). Works for both paths to the saved card: straight after Save and
    after "Not now" on the prompt. Checked at 360/390/1280 px: focus on the h1, in view, no outline.
    New `savedFocus.test.jsx` (2 tests). One full verify run failed with Vitest workers that could
    not start and four unrelated tests timing out (machine under load; 299 of 311 tests ran); the
    next run passed 313/313 with no change. e2e 05 6/6.

## Landing strip removed and "(sample)" dropped from demo content (user request, 2026-10-11)

- **Landing top strip removed** at the user's request: the blush line "RIZAL MEMORIAL COLLEGES
  GUIDANCE SERVICES · Senior High School Department (SHS)" and "Free · Private check-ins · No app
  to install" (`LandingPage.jsx`). Its three copy keys (`public.landing.strip`, `stripDept`,
  `stripRight`) are deleted; nothing else used them and no test referred to them. verify 313/313,
  e2e 03 16/16.
- **"(sample)" removed from the demo content values** at the user's request
  (`src/content/demo-content.js`). This changes the earlier demo-mode rule that every fictional value
  ends with "(sample)". The values are still fictional: "Sample Guidance Associate", "Sample
  Psychology Clinic", Room 101, `000` numbers, `example.org` emails. `docs/demo.md` now checks a
  clean build with `grep -rlE "NCMH|Room 101" dist` instead of "(sample)". Checked: the flag-off build
  contains neither; the demo build has no "(sample)". **Not changed:** the demo seed's crisis items and
  protocol step still end with "(sample)" (they live only in the local database); say if those
  should change too.

## Logo caption changed (user request, 2026-10-11)

The caption under "HingaWeb" (`SITE.tagline` in `src/config/site.js`) is now "Start with a breath",
written exactly as given (sentence case). This changes 00 Section 8.5 / 6.2, which specified
"SENIOR HIGH GUIDANCE" in 10px letter-spaced caps; the 10 px size and letter spacing stay. The logo
is now 158 px wide (was 192), so the student phone header still fits at 360 px. No test referred to
the old caption. verify 313/313, e2e 02 28/28, 03 16/16. The landing chip "SENIOR HIGH GUIDANCE
PLATFORM" is a separate copy key and is unchanged.

## Student log in links to the staff sign-in (user request, 2026-10-11)

`LoginPage.jsx`: under "New here? Create an account" there is now always a link to `/staff/login`,
labelled with the existing `staff.login.title` ("Guidance office sign in"), with a `KeyRound` icon
(aria-hidden), 44 px tall. Staff who use the landing page's "Log in" can switch to their own sign-in.
Logins are still separate: staff sign in at `/staff/login` with the second factor, and a staff
account entered on `/login` is still refused with the existing message (the Fig 9 tests are
unchanged). No new text. New `loginStaffLink.test.jsx` (1 test). verify 314/314, e2e 02 28/28. The
first e2e 02 run failed 18 tests at about 6 s each while the local Supabase containers were
restarting (edge runtime up 1 s, the logging container in a restart loop); the re-run passed
with no change.

## Guides layout and landing animation (branch ui-guides-layout, user request, 2026-10-11; merged into main 2026-10-11)

- **Guides page width.** `Main.jsx` gets a third width, `'library'` = `max-w-6xl` (1152 px); only
  `/guides` uses it (its own layout route in `routes.jsx`; `/help` stays 768 px). Side padding is
  unchanged (16 px on phones). The page header, the "Free to read without an account" chip, and
  the filter bar now all span the grid width: the filter bar gets `className="flex w-full"` through
  a new optional `className` prop on `SegmentedControl` (other uses unchanged). The lead paragraph
  keeps its existing `max-w-2xl` reading width (shared `PageHeader`, not changed).
- **Guide grid.** 1 column under 640 px, 2 from 640 px, 3 from 1024 px, 24 px gap. Cards in a row
  are equal height (`li` is flex, card `h-full w-full` through a new optional `className` prop on
  `ResourceCard`; "Read guide" was already `mt-auto`). Measured: 1/2/3 columns at 390/768/1280 px,
  rows equal, no horizontal scroll.
- **Wave picture replaced.** The three-wave SVG existed in one place only: the landing hero
  (`LandingPage.jsx`). Not on the crisis screen. (The logo's lucide `Waves` icon is a different,
  single-colour icon and is unchanged.) Now: `BreathAnimation.jsx` plays
  `public/animations/hinga-breath.lottie` (downloaded from lottie.host, 8.7 KB) with
  `@lottiefiles/dotlottie-react@0.20.0` (installed `--save-exact`), loop + autoplay, loaded with
  `React.lazy` (`lazyNamed`). The player's 1.2 MB WebAssembly renderer is bundled from
  `node_modules` (`?url`) and set with `setWasmUrl`, because by default the player fetches it from
  cdn.jsdelivr.net / unpkg.com. Checked: no request leaves the site.
  - In a reserved `aspect-square` box, 200 px wide, in the old picture's spot, `aria-hidden`, nothing
    focusable; the box does not change size while loading. The animation is a 512×512 square
    illustration, so it cannot match the old 420×75 strip; 200 px fits the empty space beside the help
    card on desktop.
  - Reduced motion: no autoplay, no loop; the still first frame shows (checked: two captures 1.5 s
    apart identical).
  - **CSP:** `vercel.json` `script-src` gains `'wasm-unsafe-eval'` (needed to run same-origin
    WebAssembly; it does not allow `eval()` of JavaScript or outside scripts).
  - **Colours:** the illustration uses its own palette (skin, hair, light blue, purple, greys), not
    the app's colour tokens. It is decorative, not system output; flagged for review.
  - The service worker precaches the new 168 KB player chunk (all `.js` files are precached); the
    `.wasm` and `.lottie` are not precached, so offline the box stays empty (decorative only).
- Checks: verify 314/314 (check:copy and check:colours OK), check:bundle OK (core views 255–268 KB),
  e2e 03 16/16, 06 3/3.

## Hero animation bigger and centred (branch ui-hero-animation, user request, 2026-10-11; merged into main 2026-10-11)

Branched from `ui-guides-layout`, not `main`: the Lottie animation exists only on that unmerged
branch (`main` still has the wave SVG), so merging this branch also brings in the guides layout.
`LandingPage.jsx` only:

- The hero row is `md:items-stretch`; the left column fills the row; the help card is wrapped in
  `md:self-start` so its own height is unchanged (the card component is not edited).
- The animation wrapper (`aria-hidden`, `pointer-events-none`) sits under the reassurance line,
  `flex-1` + `items-center justify-center`, so the animation is centred in the leftover space.
- Reserved box: 260×260 below 640 px, 360×360 from 640 px, 480×360 from 1024 px. The brief said
  about 400 px tall on desktop; at 400 the figure's feet ended about 120 px below the help card, so
  360 is used (feet about 80 px below the card; box bottom 106 px below). The box never moves while
  the player loads (measured).
- The player is `scale-[1.4]` inside the box (the .lottie has empty space around the figure); the
  figure stays inside the box. The wrapper is `overflow-x-clip` (only the transparent canvas edges)
  so the page never scrolls sideways; vertical overflow stays visible.
- A blush circle (`bg-blush`, #FDE4EA, 85 % of the box height) sits behind the figure. No shadow,
  no new colour.
- Unchanged: decorative and not focusable, still frame under reduced motion (checked), lazy player,
  self-hosted files (no outside requests, checked), crisis screen untouched.
- Checks: verify 314/314 (check:copy OK), e2e 03 16/16 (axe on `/` included), no horizontal scroll at
  390/768/1280/1440 px.

## Hotline number shown once (branch ui-hotline-cleanup, user request, 2026-10-11; merged into main 2026-10-11)

The plain monospace number line under each hotline is removed; the number stays in the Call button
("Call {number}", tel: link and accessible name unchanged).

- `HotlineList.jsx` (shared by the landing "Need help right now?" card, `/help`, and the request and
  request-sent pages): the `font-mono` number line is deleted. Description to button gap is the
  existing 12 px (`gap-3`). The Call button gets `py-2 text-left leading-snug` and a non-shrinking
  icon, so the long NCMH label wraps neatly to two lines on phones.
- `CrisisPage.jsx`: the crisis screen does **not** use `HotlineList` (it has its own `ContactRow`,
  because its labels follow the Bisaya/Tagalog switch). Its hotline line was "number • description";
  it is now the description only, and its Call button gets the same wrapping classes. The crisis
  screen stays in the main bundle (no lazy loading); numbers remain visible inside the buttons.
  The emergency banner at the top ("…call this number: 911") is unchanged.
- No test looked for the plain number text (all hotline tests find the Call links by their
  accessible names), so no test was changed.
- Checked on a demo build (real numbers): home, `/help`, and the crisis screen at 390 and 1280 px;
  `tel:09178998727` and `tel:911`; at 390 px the NCMH button wraps to two lines inside the card, no
  clipping, no horizontal scroll. verify 314/314 (check:copy OK), check:bundle OK, e2e 03 16/16,
  05 6/6 (axe on `/`, `/help`, `/crisis` included).

## Hero columns end on the same line (branch ui-hero-balance, user request, 2026-10-11; merged)

`LandingPage.jsx` hero only.

- From 1024 px: 2-column grid, `items-stretch`; the help card is no longer `self-start`, so it sets
  the row height. The left column is `flex h-full flex-col`; text, buttons, and reassurance line keep
  their natural size. The animation wrapper is `relative flex-1 overflow-hidden` with no height of
  its own; the player is `absolute inset-0` (canvas `size-full`, fit contain, centred) at
  `scale-[1.15]` (was 1.4). The 480 px max-width, aspect-ratio box, and `overflow-x-clip` from
  ui-hero-animation are removed.
- **Minimum height 180 px, not 260 px:** the space left under the text is about 205 px (flag-off and
  demo builds alike), so a 260 px minimum made the left column 55 px taller than the card and left
  55 px of blank space inside the card. With 180 px the card decides: measured at 1280, 1440, and
  1920 px, the animation bottom equals the card bottom (0 px) and the card has no blank space (1 px).
  The figure is smaller than before (about 170 px tall) because it now fits the leftover space.
- Below 1024 px the columns stack (they used to sit side by side from 768 px); the animation is a
  fixed 240 px tall (`h-60`) after the buttons, then the help card.
- Blush circle: `h-[85%] max-w-[85%]`, centred; the height is the smaller side at every width, so
  it is 85 % of the smaller side and is never cut off (checked).
- Spacing to "How HingaWeb works": 64 px from 1024 px (`gap-12` + `lg:mb-4`), 48 px below.
- Unchanged: aria-hidden, no pointer events, not focusable; still frame with reduced motion
  (checked); lazy player; self-hosted (no outside requests); crisis screen untouched.
- Checks: verify 314/314 (check:copy OK), e2e 03 16/16 with axe, no horizontal scroll at 390 and
  768 px, box does not jump while loading.

## New logo (branch ui-new-logo, user request, 2026-10-11; merged)

- **Files:** `public/hingaweb-mark.svg` and `public/hingaweb-logo.svg` were not in `public/` as
  stated. `hingaweb-logo.svg` was copied from `Downloads/` (identical to the file attached to the
  request; checked: no scripts, event handlers, or external links). **No mark file existed
  anywhere**, so `hingaweb-mark.svg` was made from the full logo: same three paths, clipped to the
  logo's own pink circle (viewBox = that circle), so the breath tail outside the circle is cut off.
  Replace the file to use a different mark; the app refers to it only by name.
- `Logo.jsx`: the lucide `Waves` icon and its blush square are removed (`Waves` is no longer used
  anywhere); the mark is `<img src="/hingaweb-mark.svg" alt="" width="44" height="44">`, 36 px below
  640 px and 44 px from 640 px. Wordmark, caption, link, and its "HingaWeb home" name unchanged.
  Used by `AppHeader` (public, student, guidance, admin headers), `BareLayout` (crisis, welcome,
  waiting), and `PortalLayout` (staff sign-in); the footer has no logo. On the crisis screen it is a
  plain same-origin image (precached by the service worker), never lazy.
- Favicon: `public/favicon.svg` is now a copy of the mark (index.html already linked it).
- `public/apple-touch-icon.png`: 180×180, the mark on #FFF1F4, rendered with the Playwright Chromium
  already in devDependencies (no new packages); linked in index.html. No web manifest exists
  (`manifest: false`), so no 192/512 icons were made.
- Login and sign-up form pages: the full logo, 120 px, centred at the top of the card above the
  heading (`AuthLogo` in `AuthCard.jsx`, `alt=""`).
- Checks: verify 314/314 (check:copy OK), check:bundle OK, e2e 02 28/28, 03 16/16, 05 6/6, 08 6/6
  (axe included). Favicon and touch icon served as image/svg+xml and image/png.

## Bisaya and Tagalog drafted with AI (branch i18n-translate, user request, 2026-10-11; merged)

**Decision (user):** the 102 `[[TEAM:CEB:…]]` / `[[TEAM:TL:…]]` placeholders are replaced with
AI-drafted text. This overrides 00 Section 10.2 and must-never 11 ("never translate into Cebuano or
Tagalog"; "written by the HingaWeb team, not by AI translation"). The headers of `ceb.js` and
`tl.js` now say so. **Every line still needs a native speaker on the team to check it before the
pilot**, the crisis screen first: `docs/translation-sheet.csv` (page, key, english, bisaya,
tagalog, checked_by; crisis rows first, then assent; checked_by empty).

- Scope: only the assent walkthrough (`/welcome`, 32 keys) and the crisis screen (`/crisis`, 19
  keys) have Bisaya and Tagalog; they are the only screens with a language switch. The check-in
  page, the home page, and everything else are English only (no language switch, no ceb/tl keys),
  so they were not translated. The hotline descriptions and office details on the crisis screen come
  from `directory.js` and stay English.
- Style: everyday Davao Cebuano and everyday Tagalog; school words kept in English (check-in,
  guidance office, grade, section, class adviser, support request, permission form, pilot, test);
  HingaWeb, hotline names, numbers, and the school name unchanged; `{number}`, `{name}`, `{school}`
  tokens kept. Call buttons: "Tawag sa {number}" / "Tumawag sa {number}".
- `scripts/check-copy.js` now also checks `ceb.js` and `tl.js` with the student rules (English
  patterns). The no-clinical-words rule for Bisaya/Tagalog words themselves needs the team's check.
- Status flags unchanged: `CHECKIN_ITEMS_STATUS` and `ASSENT_COPY_STATUS` stay `'provisional'`.
- Tests unchanged. The translation-file tests only compare values that start with `[[`, so they
  pass with real text. The only `[[TEAM:` strings left in `src/` are those two test templates
  (`assent.test.jsx`, `crisis.test.jsx`); app code: 0. `docs/placeholders.md` 133 → 31.
- Checks: verify 314/314, check:copy OK (en, ceb, tl), e2e 04 (assent + language switch) and 05
  (check-in + crisis) passed; at 390 px no overflow or placeholders on `/crisis` and `/welcome` in
  all three languages; switching language on `/crisis` makes no network request (crisis screen stays
  in the main bundle).

## Guide captions and translated-text spacing (branch ui-guide-captions, user request, 2026-10-11; merged)

**A. Captions.**

- New `src/content/guide-summaries.js`: the 12 captions from the request, each with Bisaya and
  Tagalog (AI draft), matched by link (site `www.youngminds.org.uk` + last path part). There is no
  `summary` column: adding one would mean a migration (must-never 18), so the captions live with the
  app's other static content. A guide whose link is not listed shows no caption and no source line;
  with the demo data every one of the 11 published guides (and the "Sleep and routine" draft) is
  listed, so no guide is missing a caption. With the plain seed (example.org links) cards show none.
- `ResourceCard.jsx` (used by `/guides`, `/resources`, and the landing page's four guides): chip,
  title, caption (15 px, ink-muted, `leading-normal` = 1.5, `line-clamp-2`), source line (13 px,
  "From YoungMinds · opens in a new tab"), divider, "Read guide". The link keeps
  `target="_blank" rel="noopener noreferrer"` and now has
  `aria-label="Read guide: {title} (opens in a new tab)"` (it contains the visible "Read guide").
  New English keys `public.guides.source` and `public.guides.readLabel`.
- `/resources`: same grid as `/guides` (1/2/3 columns from 0/640/1024 px, 24 px gap, equal-height
  cards), and the same 1152 px page width (its own layout route; other student pages stay 768 px).
  Ranking order unchanged (still an ordered list).
- Bisaya/Tagalog: the source line is in `ceb.js`/`tl.js` (`public.guides.source`), the captions in
  `guide-summaries.js`; both are in `docs/translation-sheet.csv` (now 64 rows, checked_by empty).
  They are not shown yet: `/guides` and `/resources` have no language switch.
- `check-copy` also checks the captions in all three languages.

**B. Spacing with longer Bisaya/Tagalog text.** Only the crisis screen and the assent walkthrough
show Bisaya/Tagalog (the only screens with a language switch). Fixes:

- `SegmentedControl.jsx`: new `nowrap` prop (group `flex-nowrap whitespace-nowrap shrink-0`,
  buttons `shrink-0 whitespace-nowrap`); used for the language switcher on `/crisis` and
  `/welcome`. All three buttons keep the same `min-h-11 px-4`. Other segmented controls (filters,
  request status) still wrap as before.
- `Chip.jsx`: new `shape="wrap"`: `rounded-2xl`, `px-3.5 py-1.5`, `leading-[1.4]`, `max-w-full`
  instead of a stretched pill. Used for the crisis chip and the assent step chip.
- Crisis and assent header rows: `flex flex-wrap items-center justify-between gap-3`. When chip and
  switcher do not fit on one line, the switcher moves to its own line, left-aligned, 12 px below.
- Measured on `/crisis` and `/welcome` at 390/768/1280 px in all three languages: switcher always on
  one line with equal button heights, never overlapping the chip, no clipped text, no sideways page
  scroll. `/guides`, `/resources`, check-in, and home (English only) at the same widths: no
  clipping, no sideways scroll. The crisis screen stays in the main bundle; switching language makes
  no network request.
- Checks: verify 314/314, check:copy OK (en, ceb, tl, captions), e2e 03, 04, 05, 06 passed (axe
  included).

## Crisis header: chip and switcher on one row (branch ui-crisis-header, user request, 2026-10-11; merged)

Fixes the previous change, where the long Bisaya/Tagalog chip pushed the whole switcher onto its
own row at every width (the row could wrap).

- Crisis and assent header rows: `flex flex-col gap-3 sm:flex-row sm:items-center
sm:justify-between sm:gap-4`. From 640 px the row never wraps: the chip has `min-w-0` and wraps its
  text (2 lines in Bisaya/Tagalog), the switcher stays right-aligned and never shrinks. Below 640 px:
  chip, then switcher, 12 px apart. The crisis chip is full width on phones; the short assent step
  chip keeps its own width (`self-start`).
- `SegmentedControl` `nowrap` (the language switcher only): below 640 px a full-width grid with one
  equal column per option (`grid-cols-[repeat(var(--seg-cols),minmax(0,1fr))]`), centred labels;
  from 640 px inline, one line, never shrinks. Buttons keep `min-h-11 px-4` and the dark selected
  style. Keyboard unchanged (roving Tab stop, arrows move focus, Enter/Space selects, focus ring).
- The switcher appears only on `/crisis` and `/welcome` (not on check-in or home); both use it.
- Measured (demo build): at 640/768/1280 px chip and switcher on one row in all three languages,
  switcher right-aligned; at 390 px switcher full width, three 100 px buttons, no blank space, all
  buttons 44 px tall, no sideways scroll. verify 314/314, e2e 04 and 05 passed (axe included).

## Student side interactive touches (branch ui-interactive, user request, 2026-10-11; merged)

Four parts, one commit each (plus a focus fix).

- **Part 1 (feedback):** `index.css` `.btn-motion` (all `buttonClasses` buttons: lift 1 px + soft
  shadow on hover, scale 0.98 on press), `.card-hover` (guide cards, "How HingaWeb works" cards,
  hotline cards: lift 2 px, blush-strong border, "Read guide" arrow slides 4 px; also on keyboard
  focus inside the card), `.link-grow` (nav items: underline grows left to right).
  `SegmentedControl` (filters, language switcher, request status): the dark selected pill is one
  element that slides (200 ms); until measured, the selected button paints its own background.
  Reduced motion removes all movement. The crisis screen is wrapped in `.no-motion` (no
  transitions, no lift, no shadow on hover).
- **Part 2 (check-in one question per screen; user decision to update specs):** `CheckInPage.jsx`:
  steps 1–6 are the six questions (same items, order, wording, choices), step 7 is the optional note
  and Save. Back / answered count / Next (or Save) in the sticky bar; Next is manual, never
  automatic; Save stays disabled until all six are answered (same hint text). Progress: a row of six
  dots plus "Question n of 6" (there are 6 questions, not 4; no percentage). The step is kept in the
  in-memory draft, so Back and a trip to /crisis keep everything. After Back/Next, focus moves to the
  question text. **The safety items stay visible on every step** (moving them to the end would make
  a student answer six questions before reaching them). There was no review step before; none was
  added. Chosen answers: blush-strong background, ink border, a small check badge above the button.
  **Tests updated (navigation only, no expectation changed):** `checkin.test.jsx`,
  `savedFocus.test.jsx`, `unsavedWarning.test.jsx` (also a 15 s per-test timeout: ~26 clicks), and the
  answer loops in `e2e/phase-05/checkin-crisis.spec.js`, `e2e/phase-06/trends-resources.spec.js`,
  `e2e/phase-07/request.spec.js`, `e2e/phase-08/guidance.spec.js` (answer the visible question, then
  press Next).
- **Part 3 (breathing card):** `BreathCard.jsx`, above the first question on `/check-in` only (no
  student home page exists; user chose this). Start/Stop/Skip; in 4 s, hold 4 s, out 6 s, 3 cycles,
  then "Nice. Ready when you are."; the phase name is a polite live region; reduced motion shows the
  steps with a countdown and no circle. Skip hides it for this visit (page memory only). The 4–6 s
  breathing transitions are longer than the 150–300 ms rule on purpose (the exercise itself).
- **Part 4:** shimmer `Skeleton` (blush gradient; still with reduced motion); `Toast` ("Saved" after a
  check-in, "Request sent" on the sent page; polite live region, fades after 3 s; the full saved/sent
  pages stay); empty states keep their wording and get an icon (trends, guides, resources); `Main`
  fades each page in over 150 ms, never on `/crisis`.
- New English keys (`checkin.next/back/stepOf`, `checkin.breath.*`, `common.toast.*`) with Bisaya and
  Tagalog drafts in `ceb.js`/`tl.js` and `docs/translation-sheet.csv` (77 rows).
- Checks: verify 316/316, check:copy OK (3 languages), full e2e 02–09 passed (axe included);
  keyboard-only run of the check-in, breathing card, and guides filter; reduced motion: no movement;
  `/crisis` renders 28 ms after ticking a safety item (in-page timing), no extra downloads, no fade.

## Landing page v2 and new palette (branch ui-landing-v2, user request, 2026-10-11; merged)

Design: `docs/design/HingaWeb-Landing.pdf` (copied from Downloads; it was not in docs/design).
UI only: no routes, database, Edge Functions, scoring, login, or saved data changed (`supabase/`:
0 files changed).

- **Tokens (whole app):** canvas #f3f0f9, surface #fff, ink #28223e, ink-muted #5e5873, line #e4def0,
  action #28223e with action-ink #fff, plus accent, lavender, mint, mint-ink, peach, butter, help-bg,
  help-strip, help-ink, footer. Existing names kept: blush = lavender #e3daf5, blush-strong #d3c7ef and
  surface-muted #f7f5fb are **derived shades not in the design list**, canvas-alt = canvas. Headings
  (h1–h3) use Bricolage Grotesque 700/800, self-hosted (`@fontsource/bricolage-grotesque` 5.3.0,
  latin only; +44 KB). axe: no violations on home, /guides, /help, /resources, /trends, check-in,
  /crisis, and the staff queue.
- **Strip** on public pages (`CrisisStrip.jsx`), names and numbers from `directory.js` (no hard-coded
  numbers). The config holds "0917 899 8727 (landline: 1553)" as one value, so the strip shows it as
  is instead of "· or 1553 from a landline". Links keep the 44 px tap height, so the strip is taller
  than in the PDF. Phones: two lines (lead + emergency, then the main hotline).
- **Header:** public nav How it works (/#how), Breathe (/#breathe), Guides, Get help (/help).
  Section links are plain links (never "current"). Student nav unchanged.
- **Hero:** label, plan's Fig 7 text unchanged, "Try a check-in" (/check-in), "See how it works"
  (#how); right: lavender blob with the existing Lottie (lazy, reserved size, still frame with
  reduced motion). The PDF's window illustration is replaced by the Lottie as instructed.
- **Mood picker:** radio group; same lavender face for every choice (the PDF's coloured faces were
  not used); memory only, never saved/sent/scored (checked: storage empty, no requests).
  **Plan conflict for the team:** D-19 says the landing page has no demo check-in. The picker asks
  how today is but stores and scores nothing; flagged for review.
- **How it works:** card 1 says "school, home, your mood and your stress" instead of the PDF's "mood,
  sleep and stress" (the check-in has no sleep question).
- **Breathe:** mint section; shares the breathing timer with the check-in card (`useBreathing.js`).
- **Short reads:** three published guides by preference (sleep, exam stress, friendships, …).
  "Sleep and routine" is a **draft** in the demo data, so it does not show (publish it to show it
  first). Topic labels are the app's areas, not the PDF's "Rest"/"Reaching out". No "[X] min read".
- **If you need help right now:** replaces the "Need help right now?" card; Call buttons from the
  directory (no plain number line); office row uses `GUIDANCE_OFFICE` location and hours; "Request a
  talk" links to /request (the existing guard sends signed-out visitors to log in).
- **FAQ:** the PDF shows the questions closed, so the answers were written from existing approved
  copy. "Who can see my check-ins?" is written from the RLS policies (checkins: owner only, no staff
  policy; support_requests/crisis_events: guidance with the second factor, only the disclosed copy).
  **Needs team and guidance office confirmation.** Note: database operators (service role/owner)
  are not limited by RLS. "Is HingaWeb a diagnosis?" (and "Diagnosis ba ang HingaWeb?") is
  allowlisted in `src/copy/allowlist.js` (user design decision, not a plan phase).
- **Footer:** dark site footer on public and student pages; staff, portal, and logo-only screens keep
  the plain footer. **No Privacy link: there is no privacy page.** The school footer line stays.
- New text in Bisaya and Tagalog (AI drafts) in `ceb.js`/`tl.js` and the sheet (137 rows). The landing
  page has no language switch, so it shows English only.
- **Tests updated:** `src/features/public/public.test.jsx`, `e2e/phase-03/public.spec.js`,
  `e2e/phase-03/offline.spec.js` now find the hotlines in "If you need help right now" (the card's
  new name; the unit test counts only its Call links). FAQ answer 1 does not repeat the hero's
  allowlisted sentence word for word, so the existing hero test still finds it once.
- Checks: verify 316/316, check:copy OK (3 languages), check:bundle OK, full e2e 02–09 passed (03 and
  09 re-run in full after two tests stalled for 9–15 min while the machine was suspended; both pass
  in normal time), crisis 34 ms after a safety tick.

## Crisis strip removed (user request, 2026-10-11)

The hotline strip at the top of public pages ("Need to talk to someone right now? …") is removed
(`CrisisStrip.jsx` deleted, `PublicLayout.jsx`), with its copy keys (`nav.strip.*` in en, ceb, tl)
and its two translation-sheet rows (now 135). The hotlines stay on the landing page ("If you need
help right now", with Call buttons) and on `/help`.

- Also (same request): the footer tagline reads "HingaWeb, a mental health platform for senior high
  students." (was "a guidance platform"; Bisaya/Tagalog drafts updated), and the hero label "For
  senior high students and their guidance office" (with its leaf icon) is removed, with its copy key
  in en, ceb, tl (sheet: 134 rows).
- Test timing: `checkin.test.jsx` and `savedFocus.test.jsx` get a 15 s per-test limit
  (`vi.setConfig`). With one question per screen these tests make many clicks and timed out at 5 s
  under full-suite load; alone they pass. No expectation changed.

## "My requests" card for students (user request, 2026-10-11)

**Question (user):** how can a student know whether the guidance office has looked at what they
sent? Before this change they could not: check-ins are never seen by staff, and after the "Your
request was sent" screen no student page showed a request again (`support_requests` has no student
SELECT policy). **Decision (user):** add a small "My requests" card. This is a **new feature, not
in the plan** (no figure); the wording below was chosen by the assistant and **needs team and
guidance office confirmation**.

- **Where:** the student's home after sign-in, `/check-in`, under the check-in form (and under the
  "saved" card after saving). It shows only when the student has sent at least one request; the five
  newest are listed, each with its reference ("Ref 1a2b3c4d") and the date sent.
- **Three steps only**, mapped in the database so the office's own words never reach the student:
  | Office status                                                                               | Student sees                                             |
  | ------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
  | pending, never opened                                                                       | Sent                                                     |
  | pending but opened (any audit row: view, status change, follow-up, tag), reviewed, referred | Seen by the guidance office (with the date first opened) |
  | resolved                                                                                    | Closed (with the date)                                   |
  | "Referred" is never shown: it could worry a student before anyone has spoken to them.       |
- **Database:** new migration `20261011000100_my_requests.sql` adds `my_support_requests()` (security
  definer, students only, own rows only). It returns `id`, `created_at`, `stage`, `seen_at`,
  `closed_at` and nothing else: no note, concern, triage, office tag, follow-up date, or status word.
  The RLS policies and table grants are **unchanged**; students still cannot read `support_requests`.
  Seen/closed dates come from `staff_access_audit`. New pgTAP file `09_my_requests.test.sql`.
- **Privacy:** nothing is stored on the device; the card is loaded fresh on each visit. The student
  can see when the office first opened a request (it does not say who).
- Bisaya and Tagalog drafts (AI) in `ceb.js`/`tl.js` and the sheet (16 rows, now 150). `/check-in`
  has no language switch, so the card shows English only.
- **Tests:** `src/features/requests/myRequests.test.jsx`; e2e: phase 07 checks the three requests
  show as "Sent", phase 08 checks the request shows as "Seen by the guidance office" after guidance
  opens it. `src/test/mockSupabase.js`: `rpc` now resolves to `{ data: null, error: null }` by
  default (it returned `undefined`), because the check-in page now calls an RPC when it opens. No
  test expectation changed.

## GitHub CI failed on the first push (2026-10-11)

The `CI / verify` workflow failed on GitHub (Linux) though `npm run verify` passes locally:
`public.test.jsx` › "has no 30-second demo check-in and no free-text box" threw
`ReferenceError: IntersectionObserver is not defined` from the dotlottie player. The landing page's
breathing animation is lazy-loaded; on the slower CI runner it finished loading mid-test, and jsdom
has no IntersectionObserver (or real canvas/WebAssembly rendering). Reproduced in a `node:24.21.0`
container. **Fix (test environment only):** `src/test/setupTests.js` replaces
`@lottiefiles/dotlottie-react` with a no-op in unit tests. No test checks the animation (it is
decorative and aria-hidden); e2e still runs the real player. No app code or test expectation
changed. Verify passes in the Linux container (57 files, 321 tests).

## "Suggested for you": the guide ranking made visible (branch ui-cbf-visible, user request, 2026-10-13)

The existing content-based ranking (`rank-resources`, Equation 2) now shows outside `/resources`.
The ranking itself is unchanged: `supabase/` 0 files changed, and the browser still gets only each
guide's order and area, never a similarity number or a vector.

- **Plan conflict for the team:** Fig 13 / plan 06 says "no 'match' wording". At the user's request
  `/resources` now marks the first three guides under "All" with a **"Top match"** chip and adds the
  line "The first guides match your latest check-in best." Topic tabs keep the ranked order with no
  chip. Numbers, scores, and bands are still never shown.
- **After a check-in is saved** (`/check-in`): "Suggested for you" with the top 3 guides, under the
  saved card and above "My requests", only after any help offer is answered. A safety tick still goes
  straight to `/crisis`, which never shows suggestions or calls `rank-resources`.
- **`/request/sent`:** the same top 3, only when the request came from the check-in's help offer
  (`fromCheckin` in the route state).
- **Home (`/`):** the top 2 for a signed-in student with full access. Nobody else triggers the
  ranking call.
- Nothing shows when the student has no check-in, no guide is published, or the ranking fails. After
  a check-in a placeholder shows while it loads; the home row shows nothing until it is ready.
- `/resources` with no check-in: the title reads "Do a check-in to get guides picked for you." and
  the body sentence is removed.
- **Code:** the call moved from `ResourcesPage.jsx` to `useRankedResources.js` (with the owner-only
  `resource_views` record); new `SuggestedGuides.jsx`; `ResourceCard` gets a `topMatch` prop. Each
  place makes its own call (no cache).
- New English keys (`resources.orderNote`, `resources.topMatch`, `resources.suggested.*`) with Bisaya
  and Tagalog drafts (AI) in `ceb.js`/`tl.js` and the sheet (7 rows, now 157). These pages have no
  language switch, so they show English only.
- **Tests:** new `src/features/resources/suggestions.test.jsx` (9 tests). `resources.test.jsx`: one
  new test for the chip and line; **one expectation changed at the user's request**: the ranked list
  may now contain "match" (numbers, "score", "similar", "band" are still checked for).
  `src/test/mockSupabase.js`: `functions.invoke` resolves to `{ data: null, error: null }` by default,
  because the saved check-in screen now calls `rank-resources`. New e2e
  `e2e/suggestions/suggestions.spec.js` (desktop only; loads the demo records): Hannah's check-in puts
  "Managing exam pressure" first, Bea's puts "Young carers" first, the top-3 chips, the home row, and
  no call on the way to `/crisis`, with axe on each page.
- Checks (2026-12-03): lint, check:copy, check:colours, unit 331/331, build, check:bundle OK. Full
  e2e 02–09 passed the plan's way (reset + `dev-enrol-totp` per phase; 75 passed, mobile skips as
  designed).
- **E2E fix (test only, first run):** the suggestions spec's safety-tick test used `.check()`, which
  waits to confirm the box is ticked; the app leaves for `/crisis` at once (the failure snapshot shows
  "Help is available right now"), so it timed out. Now `.click()`, as in
  `e2e/phase-05/checkin-crisis.spec.js`. No expectation changed. After the fix the suggestions spec
  passed 5/5 (desktop).

## Phase 11: decisions from the December 4 manuscript (branch phase-11-decisions, user decision, 2026-12-05)

Source: `HingaWeb_System_Implementation_Plan.md` (2026-12-04), which compares the repo with the
manuscript revised December 4. **The December 4 manuscript itself is not in the repo**; section and
table numbers below are the plan's. The user adopted the plan's recommendations, except that the
scoring order waits for the raters. Phases 13, 14 and 12 follow, in that order.

| #   | Decision                                                                                                                             | Where it lands                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| 1   | A check-in row holds mood only ("doing well") or mood + stress + c1..c4, enforced by an all-or-none CHECK                            | Phase 13 (schema and the branching check-in) |
| 2   | Referral notes become `referred_to`, one of four fixed targets (guidance office, IPBM, external professional, hotline); no free text | Phase 14                                     |
| 3   | Login codes go by email only for the pilot                                                                                           | Phase 12                                     |
| 4   | Gray zone or guardrail floors first: **taken to the raters, `saw.js` unchanged**                                                     | Brief below                                  |
| 5   | Keep the repo's 8 audit actions (plus `contact_attempt` in Phase 14)                                                                 | Manuscript only                              |
| 6   | Parental consent after the study is one switch                                                                                       | Done here                                    |

- **Decision 6:** migration `20261205000100_parental_consent_flag.sql` adds
  `parental_consent_required()` (returns true) and makes `student_has_tier2()` use it. While it is
  true nothing changes (both consents, D-27). If the school answers on December 16 that parental
  consent is not needed after the study, a new migration re-creates the function with
  `select false` and assent alone gives Tier 2. **The plan gives only the section number (2.1.3.19);
  "after the study" was read as "once the research period ends". Check against the manuscript.**
  **Question for the school:** with the switch off, a student whose parent withdrew consent would
  still get Tier 2. Is that intended? pgTAP `10_parental_consent_flag.test.sql` flips the switch
  inside its transaction.
- **Decision 4:** `scripts/gray-zone-report.js` writes `docs/raters/gray-zone-and-floors.md` from the
  live `saw.js` and config. With the provisional config, 95 of 625 profiles go to For Review and 72 of
  those have a floor fired (the plan's numbers, checked). They split two ways: 18 sit beside 2.25,
  where the P2 floor settles the band; 54 sit beside 3.5, where the floor only guarantees P2. "Floors
  first" would put 28 of the 54 straight into P1 with no person looking first. The brief gives three
  options (A today, B floors first, C floors first beside 2.25 only) with their band totals.
  Unit tests: `scripts/gray-zone-report.test.js`.
- **For the manuscript (team):** Table 10 (decision 1), "record referral notes" becomes "record the
  referral target" in 2.1.3.9, 2.1.5.2.4, 2.1.5.2.7 and Fig 26 (decision 2), section 1.2 says email
  only (decision 3), Table 19 lists the repo's actions (decision 5).
- Checks (2026-12-05): verify 338/338, test:db 10 files (169 tests), e2e phase 02 and 04 passed
  (33). A first e2e run alongside `verify` failed one axe check on `/login` (colours caught mid
  fade-in) and one unit test timed out; both pass when run on their own. Run them one at a time.

## Phase 13: the check-in follows the Rizalian Wellness Check (branch phase-13-checkin-branching, user decision, 2026-12-06)

Source: the implementation plan's Phase 13 (2.1.3.11, 2.1.3.12, 2.1.3.15) and Phase 11 decision 1.
**All new student wording is a draft taken from the plan, for the guidance office review on
16 December 2026** (the user: "draft it, mark it provisional"; mood Good or Very good = doing well).
`CHECKIN_ITEMS_STATUS` stays `'provisional'`, so `build:pilot` still fails until the office approves.

- **The flow** (`checkinSteps()` in `src/config/checkin-items.js`): the opening question is now
  "How are you feeling?" (the mood column, was "How has your mood been today?").
  - **Good or Very good (stored 4 or 5, `DOING_WELL_MIN`):** "Glad you are doing well." with the
    optional note, then Save. The row holds mood (and the note) only. `evaluate-checkin` is not
    called and nothing is scored. The saved screen shows "Guides to keep handy": the published
    guides A to Z (`rank-resources` answers `basis: 'general'`), not matched to anything.
  - **Very low, Low or Okay:** C1, C2, C3 (each with the line "What is taking up the most space for
    you right now?"), C4, stress, a Safety step, the note, then the existing prompt and request
    flow. All six are saved, as before.
- **Design note, for the review:** the plan's "What's taking up the most space?" is shown above each
  of C1 to C3, and **each is still rated 1 to 5**, because Equation 1 and the guide ranking need all
  three. One question where the student picks an area would need a new scoring rule from the raters.
- **Safety items stay on every screen of both paths** (the October 11 decision), so a student who is
  doing well can still tick one. The Safety step on the longer path is a pointer to them ("One more
  thing before you finish"), not a second copy.
- **Stepper:** `StepDots` is replaced by a labelled stepper (Feeling, Concerns, Safety, Note; only
  Feeling and Note on the short path), an `<ol aria-label="Check-in steps">` with
  `aria-current="step"`. "Question n of m" stays under it. The progress line now reads
  "{answered} of {total} answered" (1 or 6).
- **Schema** (migration `20261206000100_checkin_branching.sql`):
  - `checkins`: c1..c4 nullable, mood NOT NULL, and a CHECK that a row is mood only or has all of
    c1..c4 and stress. **The migration assumes no existing row has an empty mood** (true for the
    seed and the demo; the pilot has not started). Old rows with mood 4 or 5 and ratings stay valid.
  - `crisis_items.protocol_ref` and `crisis_events.protocol_ref` are NOT NULL (Tables 13 and 14), with
    a check that the step has at least 2 characters. The admin "Add agreed item" dialog now requires
    it ("Protocol step", was "(optional)").
  - `create_support_request()` refuses a score or a band other than For Review when the check-in has
    no ratings (as it already did with no check-in).
- **Edge Functions:** `rank-resources` returns the general list for a mood-only check-in;
  `evaluate-checkin` returns no prompt; `submit-support-request` sends the request to For Review with
  no score. The disclosed copy then has empty c1..c4. Mood is never shared, so the request screen
  says "Your latest check-in on {date} asked only how you were feeling, so no answers are shared."
  and the guidance detail says "No check-in answers were shared with this request, so it went to For
  Review with no score." (one sentence for both cases, so it says nothing about mood).
- **Crisis items, v1-draft** (`supabase/seed.sql`, same ids, `set_version = 'v1-draft'`), for the
  three KII Round 3 concerns. Wording is a draft for December 16:
  1. "I am thinking about hurting myself or ending my life." Protocol: `[[GUIDANCE:protocol_harm_to_self]]`
  2. "I am thinking about hurting someone else." Protocol: `[[GUIDANCE:protocol_harm_to_others]]`
  3. "Someone is hurting me, or I do not feel safe." Protocol: "Tell the Child Protection Committee
     or the principal, then refer to DSWD." (from the plan)

  **Question for the guidance office:** the protocol steps for items 1 and 2. The placeholder count
  went from 31 to 27 (`docs/placeholders.md`).

- **Branching map:** `node scripts/branching-map.js` writes `docs/branching.md` (a Mermaid flow, each
  screen's wording and answers, the safety items and their protocol steps, and four questions for
  December 16). It is built from the live config, copy and seed; a unit test fails if the file is
  out of date.
- **Demo seed:** Ana's four Good check-ins are now mood only, Elijah's request check-in has mood Okay
  (so it still bands P3), and the demo uses the v1-draft crisis items instead of adding "(sample)"
  items. **This will conflict with the unmerged `dev-staff-2fa` branch, which also edits
  `scripts/demo-seed.js`.**
- **Translations:** AI drafts in `ceb.js` and `tl.js` for the 14 new student keys, with rows in
  `docs/translation-sheet.csv` (now 171 rows). They need a native speaker's check like the rest.
- **Tests:** `answerCheckin()` helpers (`src/test/answerCheckin.js`, `e2e/helpers/checkin.js`) read
  each screen's question and tap the answer given for it, so specs no longer depend on the screen
  order. New unit tests for the branching, the stepper, the general list, the mood-only request, and
  the required protocol step. New pgTAP cases in 02, 03, 04 and 06. New e2e: the doing-well path saves
  mood only, never calls `evaluate-checkin`, and shows "Guides to keep handy".
- **For the manuscript (team):** Fig 11 and 2.1.3.11 describe the two paths; Tables 13 and 14 now
  match the schema (protocol step required).
- Checks (2026-12-06): verify 358/358 (check:copy OK in 3 languages, check:colours, build, check:bundle),
  test:db 10 files (180 tests), e2e 02–09 and suggestions passed the plan's way (reset +
  `dev-enrol-totp` per phase; 81 passed, mobile skips as before). The first e2e run found two test
  problems, both fixed: the e2e `answerCheckin()` read the page before it had loaded and skipped the
  first question (it now waits for the first screen), and phase 09's "Protocol step" label also
  matched the confirm checkbox (now an exact match).

## Phase 14: contact attempts, the open-door message, and the referral target (branch phase-14-contact-attempts, user decision, 2026-12-06)

Source: the implementation plan's Phase 14 (1.3.2.5, 2.1.3.14) and Phase 11 decision 2.

- **Contact attempts** (migration `20261206000200_contact_attempts.sql`):
  - `support_requests.contact_attempts` (0 to 3, default 0). It has no UPDATE grant: only
    `record_contact_attempt(id)` changes it (guidance only, open requests only, at most three). The
    guard trigger allows it to go up by exactly one, even for the database owner.
  - Each attempt writes one `contact_attempt` row to the audit trail, by the database, with the
    staff member's name. The audit trail now has 9 actions (decision 5's 8 plus this one); the
    admin "Audit trail" filter lists it as "Recorded contact attempt".
  - Request detail: a "Contact attempts" card with "Contact attempts: n of 3" and a "Record a
    contact attempt" button, disabled at 3 and on a resolved request. There is no confirm step; the
    button is disabled while saving, so a double click records one attempt.
  - Queue: `support_queue` has the count, shown as a "Contact attempts: n of 3" marker once there is
    one.
- **Overdue and first contact:** a contact attempt now counts as office action, so it clears
  "Follow-up overdue" (the plan) **and also counts as first contact** for the "No first contact in 3
  school days" marker. The plan only names `is_overdue`; counting an attempt to reach the student as
  first contact is my reading. **Check:** if the manuscript's first-contact time must be a status
  change only, remove `'contact_attempt'` from `first_contact_at` in the view.
- **Open door:** `my_support_requests()` returns a fourth stage, `open_door`, once there are 3
  attempts and the request is not resolved (resolved still shows Closed). The student's card shows it
  on the "Seen" step with: "The guidance office has tried to reach you about this request. Their door
  is open: you can drop by the office whenever you are ready." **This wording is a draft; the plan
  says the office approves it** (16 December). The number of attempts never reaches the student.
  AI drafts in `ceb.js` and `tl.js`, and a row in `docs/translation-sheet.csv` (now 172 rows).
- **Referral target** (decision 2): `support_requests.referred_to`, one of `guidance_office`, `ipbm`,
  `external_professionals`, `hotline` (the targets in `src/content/directory.js`, exported as
  `REFERRAL_TARGETS`; a unit test checks they match the database). No free text. Choosing
  "Referred" on the detail page now asks "Referred to" first and saves the status and the target
  together; the database refuses a new referral without a target. The target shows as "Referred to:
  ..." with a "Change" button, and a change is audited as a referral. Requests referred before this
  migration keep an empty target.
- **Demo seed:** the two referrals name their targets; Carlo's request has one attempt and Ana's
  three, so `student.full` sees the open-door message.
- **Tests:** pgTAP `11_contact_attempts.test.sql` (attempts, the cap, the guard, the audit rows, who
  may call it, the open-door and closed stages, referral target rules, overdue); 04 and 09 now name a
  target when referring. Unit tests for the detail page (referral picker, attempts, the cap, errors,
  resolved), the queue marker, the open-door card, and the targets. New e2e in phase 08: three
  attempts then a disabled button and the queue marker, the student's open-door message, and a
  referral to IPBM that survives a reload.
- **For the manuscript (team):** Table 9 gains `contact_attempts` and `referred_to`; Table 19 gains
  `contact_attempt`; Fig 23 shows the attempts card; Fig 26 / 2.1.5.2.4 "record the referral
  target".
- Checks (2026-12-06): verify 366/366 (check:copy OK in 3 languages, check:colours, build, check:bundle),
  test:db 11 files (209 tests), e2e 02–09 and suggestions passed the plan's way (reset +
  `dev-enrol-totp` per phase; 84 passed, mobile skips as before).

## Phase 12: email-code log in and the code-locked journal (branch phase-12-otp-journal, user decision, 2026-12-06)

Source: the implementation plan's Phase 12 (1.3.2.6) and Phase 11 decision 3 (email only). Run
locally with Mailpit, as agreed; the hosted pilot needs the items under "Before the hosted pilot".

- **Student log in** (Fig 9): email, then **Send me a code**, then the 6-digit code from the email
  (`signInWithOtp` with `shouldCreateUser: false`, then `verifyOtp`). Staff are still refused on this
  page after the code, as before. An address with no account gets the same "Check your email" step
  and no email (Supabase answers `otp_disabled`; the page treats it as sent), so the page never
  tells whether an address has an account. "Send a new code" and "Use a different email" are on the
  code step.
- **Sign up** (Fig 8): the same form without the two password fields, then the code. The account is
  made from the form's metadata by the existing `tg_handle_new_user` trigger (no change there). An
  address that already has an account just gets a log-in code; a staff address is signed out again.
  A new student goes to the walkthrough (`/welcome`).
- **Removed:** the student password reset (`/forgot-password`, `/reset-password`, their pages, copy
  and links). Staff never used them: the staff portal has no "forgot password" link, and staff set
  their password on first sign-in (`/staff/setup`). **D-22's 12-character rule is now staff-only.**
  `/auth/confirmed` stays for confirmation links sent before this change.
- **Auth config** (`supabase/config.toml`): codes expire after 10 minutes (`otp_expiry = 600`, was
  one hour). The "magic link" and "confirm sign-up" emails are code-only templates
  (`supabase/templates/`, subject "Your HingaWeb code"). The sign-in and verification rate limits
  are raised to 300 per 5 minutes **for the local stack only**, because the e2e suite signs in many
  times in a row.
- **Journal** (migration `20261206000300_otp_journal.sql`):
  - Students can no longer read `checkins.note` directly (column SELECT revoked; every other column
    is still granted, so trends, the request preview and the Edge Functions work as before).
  - `my_journal()` returns the student's own notes, newest first, only when the session's JWT `amr`
    claim shows an email code (method `otp`, checked on the local stack) entered in the last 10
    minutes. Otherwise it refuses with `fresh_code_required`. It also returns `unlocked_until`.
  - `/journal` ("My Journal" in the student menu, after My Trends): the notes as cards with their
    date. When locked, **Send me a code** emails a code to the account's own address; entering it
    opens the journal. The notes leave the screen when the 10 minutes are up.
  - **My reading:** a code entered to log in also counts, so the journal is open for the first 10
    minutes after logging in. The plan says "an OTP verified within the last 10 minutes" and does
    not ask for a second code. **Check:** if the panel wants a new code every time the journal is
    opened, the page can ask for one on each visit.
  - Students without parental consent cannot open `/journal`, the same rule as My Trends. They
    cannot save a check-in, so they have no notes.
- **Still possible, by design:** Supabase Auth accepts a password for any account that has one.
  Staff have one. The local seed students also keep their dev password, and the e2e suite uses it
  to make a session without a code. The student screens never ask for a password, and the journal
  never opens on a password session. Email codes are on for the whole project, so a staff member
  could get a first-step (aal1) session with a code. Every staff screen and staff data rule still
  needs the authenticator step (aal2), as before.
- **Before the hosted pilot (blockers):**
  - A custom SMTP provider. Without one, Supabase sends only to the project team's own addresses,
    at about 2 emails an hour. One class logging in, plus journal codes, passes that at once.
  - In the dashboard, the same two code-only templates and a 600-second expiry. `config.toml` only
    sets up the local stack.
  - The hosted default allows one code per address every 60 seconds. A student who opens the
    journal within a minute of logging in sees "Too many attempts. Wait a minute, then try again."
    Until then the login code still opens the journal, so this is rare.
- **For the manuscript (team):** 1.2 "email or phone" becomes email (decision 3). Section 2.1.7.2's
  line that the code is "sent by email through Supabase Auth at no charge" needs a custom email
  provider added. Fig 8 and Fig 9 lose their password fields. The data dictionary (Table 10) notes
  that `note` is read only through the journal.
- **Not changed:** `docs/plan/` still describes password log in and the reset screens. That update
  is in Phase 16 (docs).
- **Performance check (phase 10):** it runs only against a deployed site, which has no Mailpit, so
  the student part now waits up to 2 minutes for the code to be typed by hand (`--headed`).
- **Tests:** pgTAP `12_journal.test.sql` (15 checks). Unit tests: the log-in and sign-up code
  steps, no enumeration, staff refusal, wrong codes, focus, the journal states (open, empty, locked
  then opened, wrong code, auto-lock, error), the new nav item, and the staff portal still sending
  its password (the staff page now has its own `staffLoginSchema`). E2E: phase 02 rewritten for
  codes (sign-up, routing, staff refused, wrong code, unknown address, no reset); a new phase 06
  `journal.spec.js` (a note shows after a code log-in; a password session cannot read the note by
  the API or the screen until a new code is entered). The e2e helpers read codes from Mailpit.
- Checks (2026-12-06): verify 381/381 (check:copy OK in 3 languages, check:colours, build, check:bundle),
  test:db 12 files (224 tests), e2e 02–09 and suggestions passed the plan's way (reset +
  `dev-enrol-totp` per phase; 88 passed, mobile skips as before). The first phase 02 run found two
  bugs, both fixed before this run: the staff portal lost its password (shared `loginSchema`), and a
  staff session on the student page briefly reached the staff sign-in step (an un-awaited sign-out).

## Phase 15: guidance-approved resources, office tag meanings, data alignment (branch phase-15-resources-alignment, user decision, 2026-12-06)

Source: the implementation plan's Phase 15. The plan had Phases 15 and 16 wait until after the
December 16 review; the user asked on 2026-12-06 to continue with them. The user chose: notes at
most 1000 characters, like the manuscript; drafts may lack a link (publishing needs one).

- **Resource approval.** The panel asked that "recommendations must be coming from the guidance".
  - The administrator drafts, tags, edits and deletes resources. The administrator can no longer
    publish them (the `verified_by` grants are revoked).
  - The guidance office has a new **Resources** screen (`/staff/resources`). It lists drafts
    waiting for approval and the published ones, each with its source link. **Approve and publish**
    calls `publish_resource()`, which records the office member as `verified_by`. **Withdraw
    approval** calls `unpublish_resource()`.
  - `verified_by` must be an active guidance account (trigger). The migration returns any resource
    verified by another account to draft. Locally none was; the seed and demo data already used
    `guidance.one`.
  - **My reading:** editing a published resource's title, link or tags sends it back to the office,
    because the approval was for what it said. The administrator can also **take down** a published
    resource at once (`unpublish_resource()` allows both roles), for a broken link for example.
    Taking a resource away never shows students anything unapproved. Change either if the team
    disagrees.
- **Office tag screen.** Each tag shows its KII Round 3 meaning: Green "Well-balanced.", Yellow "Has
  a concern but copes with support.", Red "Suicidal thoughts, signs of depression, or self-harm."
  The meanings live in `OFFICE_TAGS` inside the `office-tags` block, as the plan says, so
  `check:colours` passes. **Flag:** "depression" is a word `check:copy` refuses in staff copy. It
  is shown here only because it quotes the office's own definition, and `vocabulary.js` is not a
  copy file. Marked draft on screen until the office's December 16 review.
- **Schema vs. the December 4 data dictionary:**

| Item             | Now                                                                              | Manuscript action (team)               |
| ---------------- | -------------------------------------------------------------------------------- | -------------------------------------- |
| `note` length    | 1000, check-in and request notes (migration, textarea, `submit-support-request`) | none                                   |
| `mood`, `stress` | mood NOT NULL; stress empty only on a "doing well" row (Phase 13)                | Table 10 as in Phase 11 decision 1     |
| `protocol_ref`   | NOT NULL (Phase 13)                                                              | none                                   |
| `resources.url`  | empty allowed on drafts; publishing needs it                                     | Table 18: "required before publishing" |
| Audit actions    | the repo's 8 plus `contact_attempt` (Phase 11 decision 5)                        | Table 19 lists them                    |
| Table numbers    | comments use 10 to 22                                                            | none                                   |

- **Table numbers:** 37 code and test comments moved from the October numbers (8 to 20) to the
  December 4 ones (10 to 22), and a migration re-issues every table comment in the database. Not
  changed: earlier migration files (history), `docs/plan/` (Phase 16), and **`saw.js`'s two
  comments (Tables 9 and 10, now 11 and 12)**, because `saw.js` stays untouched until the raters
  decide. The +2 mapping comes from the plan's table; two points check it (checkins 8 to 10, audit
  17 to 19).
- **Panel UI items:**
  - Numbers right, text left: the count cards (accounts, consent) now put the label on the left and
    the number on the right (`CountCard`, tabular figures). No table has a numeric column; the
    computation table already right-aligns its numbers. Text inside cards that was centered is now
    left-aligned: the student log-in card, the sign-up notes, the staff verify note, the code step,
    the staff obligation card, the help page's closing card, and the session-ended card. Page
    footers outside cards stay centered.
  - Large gaps: the footer's top margin goes from 64 to 40 px, and the landing sections from 56–64
    to 40–48 px. **Question for the team:** which gaps did the panel mean? These are the largest
    in the app.
  - "One-page app": HingaWeb is a React single-page app. **Question for the team:** confirm this is
    what the panel meant.
- **Tests:** pgTAP `13_resource_approval.test.sql` (the admin cannot publish; guidance publishes;
  a draft without a link and an unknown id are refused; publishing twice changes nothing; an edit
  clears the approval; both roles can unpublish; students and anon cannot; the verifier must be
  guidance; notes of 1001 characters are refused). `06` now expects the admin's publish to fail.
  Unit tests: the approval screen, the admin edit page (no publish controls, take down), the tag
  meanings as each radio's description, the 1000-character limits. E2E phase 09: an admin draft
  stays off the public Guides page until `guidance.one` approves it.
- **Demo data:** `scripts/demo-seed.js` gives the seed guides real links. The new trigger then sent
  the four published ones back to draft, and the first e2e run caught it: the suggestions spec
  no longer saw "Managing exam pressure". The script now re-applies each guide's earlier approver
  after the relink; "Sleep and routine" stays a draft.
- Checks (2026-12-06): verify 387/387 (check:copy OK in 3 languages, check:colours, build, check:bundle),
  test:db 13 files (248 tests), e2e 02–09 and suggestions passed the plan's way (reset +
  `dev-enrol-totp` per phase; 88 passed, mobile skips as before; suggestions rerun after the
  demo-seed fix).

## Phase 16: pilot readiness and data handling (branch phase-16-pilot-readiness, user decision, 2026-12-06)

Source: the implementation plan's Phase 16. Documentation only; no code changed. Only the parts
that need no outside answer were done.

- **Placeholders: waiting.** `docs/placeholders.md` lists 27, not the plan's 31. Phase 13 replaced
  the crisis item placeholders with draft wording, leaving only the first two protocol steps. Most
  wait for the guidance office's December 16 answers. `build:pilot` still refuses to build until
  they are filled.
- **Crisis alert:** staff are alerted on the crisis channel screen only (team decision of
  9 December; the `notify-crisis` function was deleted on 12 December, see "Dec 2026 Phase 5").
- **End-of-pilot deletion.** Runbook section 8 now explains why rows cannot be deleted one by one.
  Triggers block DELETE on `staff_access_audit`, `crisis_events`, `triage_decisions` and
  `office_tags` (and `crisis_items`), and `on delete restrict` foreign keys block deleting a
  student with a request or crisis event. The procedure is to delete the Supabase project, destroy
  the encrypted backups and the passphrase, and delete the Vercel project. A deletion record
  table and a **draft paragraph for the data agreement** were added. **For the team:** how many
  days after the pilot this happens, and who the school's witness is.
- **Go-live list.** Runbook section 7 adds what `build:pilot` cannot check: the custom email
  provider, the two code templates, the 600-second code expiry and the rate limits (Phase 12); the
  placeholders; the final crisis items; and the guidance-approved resource library (Phase 15).
  Section 6 notes that the gray zone vs. floors order waits for the raters.
- **`docs/plan/`.** The ten build plans keep their October text (they are the record of how the
  system was built). Each now opens with a "Changed since this plan" note naming what Phases 11–15
  changed in it. `00-conventions.md` also has the October-to-December table number mapping, an
  updated route table (`/journal` and `/staff/resources` added, the reset pages removed), and
  updated hosted auth settings.
- **Not done (needs an outside answer):** filling the placeholders, and the data agreement itself
  (a team document).
- Checks (2026-12-06): test:db 13 files (248 tests) PASS. verify 387/387 on the second run. On the
  first run one unit test (`reference.test.jsx`, untouched here) hit the 5-second timeout. It
  passed on its own and on the rerun, and it passed in Phase 15. E2E not rerun: only `docs/`
  changed, so the code is the Phase 15 merge, which passed 88 e2e tests.

## Dec 2026 Phase 1: UI fixes from the panel (branch dec2026-manuscript-update, user decision, 2026-12-12)

Source: the user's December 2026 plan (the revised Capstone 1 manuscript and the panel's comments),
Phase 1. The user allows one local commit per phase on `dec2026-manuscript-update`; pushing needs
their OK.

- **One spacing scale.** `docs/plan/00-conventions.md` section 8.3 now lists the steps: 4, 8, 12 and
  16 px inside cards and dialogs, card padding 20 px (24 px from `md`), 24 px between page sections,
  and 32 px for page top and bottom only. Applied where the app was off the scale:
  - Auth cards use the card padding (was 24/32 px). The logo is 80 px (was 120 px), and the 24 px
    gaps inside the cards are now 16 px.
  - Empty and error states use 16 px padding (was 24 px) and a 40 px icon (was 48 px).
  - The session-ended card and dialogs use the card padding (was 32 and 24 px).
  - 20 px gaps inside cards are now 16 px. The Help page's section gap is 24 px (was 32), the
    footer's top margin 32 px (was 40), and the loading guard's padding 32 px (was 64).
  - The landing page keeps its own design (`docs/design/HingaWeb-Landing.pdf`).
- **Numbers right, text left.** `Table` columns take `align: 'right'` (right-aligned, tabular
  figures). It is used on the date columns: queue Submitted, audit Time, accounts Last sign-in,
  crisis Raised, resource library Approved on, and trends Date. The crisis "acknowledged" and
  "resolved" cells stay left, because they read "time by name".
- **Contact-attempt count.** It moves from a chip in the queue's Notes column to its own
  right-aligned column, "Attempts" ("2 of 3"). The chip is gone, so the count shows once. The
  request page keeps "Contact attempts: 2 of 3".
- **Field sizes.** `src/config/field-sizes.js` holds the sizes from the database CHECK constraints
  (the December 4 dictionary, as aligned in Phase 15). Every stored text input stops there
  (`maxLength`), and the forms validate against the same numbers:
  - registration: name 120, section 60, adviser 120;
  - staff name 120;
  - consent form version 40;
  - crisis item text 200 and set version 20;
  - resource title 160.

  Emails stop at 254 characters (RFC 5321). Supabase Auth holds them, so they are not in Tables
  10-22. `crisis_items.protocol_ref` and `resources.url` have no size in the database, so they have
  no `maxLength`. The two 1000-character notes show "N of 1000 characters" under the field. That
  count is part of the field's description, and screen readers also hear "N characters left" once
  typing pauses.

- **Kept as is:** router-only navigation and the reload-on-failed-chunk retry.
- **Waiting:** `docs/HingaWeb_Manuscript_Tables_8_and_10-22.md` was not in the repo on 2026-12-12.
  The sizes above get checked against it when it arrives.
- **Screenshots:** `docs/screenshots/phase1/` holds 14 images: login, check-in, resources, journal,
  guidance queue, request detail and admin resource library, each at 375 and 1440 px. They use demo
  data and demo content. At 375 px the check-in's "Next" bar shows mid-page: it is the fixed bottom
  bar, caught by the full-page capture.
- **Checks (2026-12-12):**
  - verify 391/391 (lint, check:copy, check:colours, build, check:bundle);
  - check:placeholders 27 listed;
  - test:db 13 files, 248 tests PASS;
  - e2e 88 passed, the plan's way (reset + `dev-enrol-totp` per phase). Phase 08's crisis test
    missed the live alert once, because the Realtime subscription was still joining after the
    reset. It passed on the rerun (10/10). No test was changed for it.

  Prettier: the changed code files are clean; `00-conventions.md` was already flagged on main.

## Dec 2026 Phase 2: the resend countdown and the journal's own code (branch dec2026-manuscript-update, user decision, 2026-12-12)

Source: the user's December 2026 plan, Phase 2 and decision 3. On 2026-12-12 the user approved both
SQL drafts with changes: a real-code e2e test that prints the amr claim, `journal_lock()` before
signing out, `new_value` as VARCHAR(22), and two items for the manuscript list. The user also chose
to keep the log-in screen's "It works for 10 minutes" (the code lifetime) and to accept that a
reload locks the journal, and asked for the "1 characters left" fix.

- **Resend countdown (60 s).** Supabase Auth sends one code a minute to an address (the hosted
  default; `supabase/config.toml` keeps `max_frequency = "1s"` locally for the e2e suite).
  `src/features/auth/codeCooldown.js` keeps the send times in memory only, never in browser storage.
  - "Send a new code" is disabled and reads "Send a new code in N seconds" until the minute ends.
  - Supabase Auth's 429 "you can only request this after N seconds" (after a reload, say) starts
    the count from N instead of showing an error. Log in and sign up then open the code step,
    because the code already sent still works. The hourly limit for the whole project (429 without
    the seconds) keeps "Too many attempts".
  - The journal's lock screen shows the same count when it is opened right after log in.
- **The journal asks for its own code (decision 3).** Migration
  `20261212000100_journal_own_code.sql`:
  - "Send me a code" calls `journal_request_code()`, then Supabase Auth emails a code.
    `journal_unlock()` counts only an amr "otp" time later than the request, in whole seconds, and
    each request opens the journal once. It returns a random key. The tab keeps the key in memory
    (`src/lib/journalKey.js`); the database keeps only its SHA-256. `my_journal(p_key)` returns the
    notes. `journal_lock()` clears it.
  - `journal_unlock_minutes()` (10) is the one place the window is set. The lock screen reads it
    (`{minutes}` in the copy). The log-in screen's "It works for 10 minutes" is the code lifetime
    (`otp_expiry`, a separate setting) and stays.
  - The new table `journal_unlocks` has one row per student and no note text. RLS is on with no
    policies and every grant revoked; only the four functions use it, and no staff account can.
  - Closing or reloading the tab forgets the key, which locks the journal. Leaving the page and
    coming back in the same tab keeps it open within the window.
  - Logging out: `AuthProvider`'s `signOut` calls `journal_lock()` before
    `supabase.auth.signOut()`. A lock call that fails, or does not answer within 3 s, never holds up
    the sign-out.
  - Real-code check: the e2e test logs in with a code from the local inbox (Mailpit), opens the
    journal (the count shows, with no error), asks for the journal's code, and enters it;
    `journal_unlock()` answers 200 with a 64-character key. The printed amr claims were
    `[{"method":"otp","timestamp":1797019282}]` after the log-in code and
    `[{"method":"otp","timestamp":1797019288}]` after the journal code: method "otp" with a numeric
    timestamp, as `journal_unlock()` expects. No change was needed.
  - The e2e test waits 1.1 s between asking for the code and entering it, because a code entered in
    the same whole second as the request does not count. No person types a code that fast.
- **The audit column (decision 4).** It was approved together with the journal migration and is in
  this commit. `20261212000200_audit_new_value.sql` adds `staff_access_audit.new_value`
  (VARCHAR(22); `external_professionals` is 22 characters). It holds the new state on a
  `state_change` row (pending, reviewed, referred, resolved) or the target on a `referral` row
  (`guidance_office`, `ipbm`, `external_professionals`, `hotline`, the ids already stored). Only
  the audit trigger writes it, and the trail stays INSERT and SELECT only. Phase 5's request
  timeline reads it.
- **`referred_to` when a request is referred (user question).** No CHECK constraint requires it. The
  Phase 14 guard trigger refuses a move into `referred` without a target, but nothing stops clearing
  the target of a request that is already referred, since staff hold UPDATE on `referred_to`. No
  row is like that today. A constraint was not added: it waits for the user's OK.
- **"1 characters left".** `tCount()` (`src/copy/index.js`) picks the `one` or `other` text. The
  counter now says "1 character left", and the countdown labels use the same rule.
- **Manuscript updates needed** (for the wrap-up list): the new `journal_unlocks` table (data
  dictionary and ERD), and Table 19 (`staff_access_audit`): the `new_value` column, plus the
  `follow_up` and `contact_attempt` actions.
- **Waiting:** `docs/HingaWeb_Manuscript_Tables_8_and_10-22.md` was still not on disk on
  2026-12-12 (searched the repo and the user folder). Phase 4's Table 8 test needs it.
- **Checks (2026-12-12):**
  - verify 417/417 (lint, check:copy, check:colours, build, check:bundle);
  - test:db 14 files, 284 tests PASS (the journal test now has 38 checks, the new audit test 13);
  - the journal window is written only in `journal_unlock_minutes()`. The Phase 12 migration still
    shows its old interval as history; the function it made is dropped.
  - e2e, each phase on a fresh database (the mobile project skips the tests that add rows):
    phase-03 16 passed; phase-04 5; phase-05 7; phase-07 4; phase-08 10; phase-09 6; suggestions 5. Phases 02 and 06 failed on the log-out wait below, then passed after the fix: phase-02 30
    passed, phase-06 6 passed (the amr printed again as method "otp" with a numeric timestamp).
- **Test wait after log out (2 attempts; no expectation changed).** Log out now waits for
  `journal_lock()` before signing out, so it takes a little longer.
  - A phase-02 test opened /login straight after choosing Log out. That abandoned the sign-out,
    and /login sent the still-signed-in student on. The test now waits for log out to finish.
  - The first fix waited for the home page. The journal test then showed that log out from a page
    only students can open sometimes ends on /login: that page's guard can see the sign-out
    before the app moves home.
  - This race is in the sign-out code from before Phase 2 (the lock call comes before it). Both
    pages mean signed out, so both tests now accept either.
  - The app was not changed. Moving home before signing out would make it always the home page;
    that waits for the user's OK.

## Dec 2026 Phase 3: a review step before saving, and a status on each check-in question (branch dec2026-manuscript-update, 2026-12-12)

Source: the user's December 2026 plan, Phase 3 and decision 2 (keep the draft wording; each
question gets `status: "pending_guidance_approval"`; production builds keep refusing provisional
items; the office reviews on 16 December).

- **Review before saving.** Both paths now end on a Review step, the stepper's last stage, and
  "Save check-in" is only there. The note step leads on with Next.
  - It lists each question on the student's path with the answer as they tapped it (C4 shows
    "Very much", not the stored 1), then the note ("No note" when blank). "Not answered" marks a
    skipped question, and Save stays disabled with the usual line until all are answered.
  - Each row has an Edit button, read as "Edit question 2" or "Edit your note". It is a button
    styled as a link, not a link, because it changes the step on the same page, not the address.
  - After Edit, the forward button reads "Back to review" once every question on the path is
    answered. If the changed answer adds questions (the first answer from "Good" to "Low"), Next
    walks through them, and "Back to review" shows when the last one is answered.
  - The safety step has no answer, so it has no row. The safety items stay below every step, the
    review included: ticking one opens the crisis screen at once, and "Back to my check-in"
    returns to the same step with the item ticked.
  - Everything stays in page memory, as before; the draft also remembers that Edit was chosen
    (`fromReview`), so a trip to the crisis screen keeps it.
- **A status on each question (decision 2).** The six questions in
  `src/config/checkin-items.js` have `status: 'pending_guidance_approval'` (`QUESTION_PENDING`);
  the wording is unchanged. `scripts/check-placeholders.js --strict` (build:pilot) now also
  refuses any question whose status is not `'approved'`, besides `CHECKIN_ITEMS_STATUS` not
  being `'final'`, so a production build still refuses the draft items. A question with no
  status is refused too.
- **For the office (16 December).** `docs/checkin-questions-for-review.md` is the table the plan
  asked for: step, question key, current wording, status. `node scripts/branching-map.js` writes
  it together with `docs/branching.md` (which now shows the review screen), and drift tests keep
  both in step with the app. After the office approves a question, set its status to
  `'approved'` and re-run the script. The review screen's own wording is draft copy too; the map
  adds it as question 5 for the office.
- The Bisaya and Tagalog check-in drafts have no review keys. /check-in has no language switch,
  and `t()` shows English for a missing key.
- **Checks (2026-12-12):**
  - verify 443/443 (lint, check:copy, check:colours, build, check:bundle);
  - `node scripts/check-placeholders.js --strict` still refuses, and now names all six questions
    (`pending_guidance_approval`);
  - e2e (the phases that go through a check-in, each on a fresh database): phase-05 8 passed (the
    new review test included, with its axe check), phase-06 6, phase-07 4, phase-08 10,
    suggestions 5;
  - no database change in this phase (test:db is unchanged).

## Dec 2026 Phase 4: hotlines above the guides, the newest approval breaks a tie, drafts never reach a student (branch dec2026-manuscript-update, 2026-12-12)

Source: the user's December 2026 plan, Phase 4, and decision 1 (the tables file is the source of
truth for Table 8 and the field sizes).

- **Hotlines first.** `src/features/resources/HotlinesFirst.jsx` shows "Need help right now?",
  the two 24/7 hotlines from `src/content/directory.js` (still the office's placeholders), and
  the not-for-emergencies line, the same as the landing page card.
  - /resources: under the page title, above the topic tabs and the guides, in every state
    (loading, error, no check-in, no guides). It needs no network, so it shows before the
    ranking answers.
  - `SuggestedGuides` (after a check-in, on the request-sent screen, on the student home): the
    hotlines come first, above the guides, whenever the guides show. With no guides to show,
    nothing shows, as before.
  - The ranked list on /resources is now named by the page title ("Suggested for you"), so
    screen readers and tests can tell it from the hotline list above it.
  - **Shown twice on two screens.** The request-sent screen (when the request came from the
    check-in's help offer) keeps its own hotline card below the guides, and the student home
    keeps its "If you need help right now" section further down. Those two screens now show the
    hotlines twice. They are not in the plan, so I left them as they were.
- **Ties go to the newest approval.** In `supabase/functions/_shared/cbf.js`, guides with the
  same similarity now sort by the newest `verified_at` first, then title A–Z, then id (before:
  title, then id). A missing approval time sorts last. The approval time only breaks ties; it
  never moves a closer match down. rank-resources reads `verified_at` with the guides and never
  sends it to the browser. The general list (after a "doing well" check-in) stays A–Z.
  - **Equal really means equal.** Two guides whose topic vectors are multiples of each other
    (managing 1 and managing 5, say) match every student equally, but the computer can get the
    two similarities 1 unit in the last digit apart (about 2e-16): 86 of the 750 such pairs on
    the 0–5 scale. Their order then came from that rounding, not from the tie-break. Similarities
    closer than 1e-9 now count as equal. Distinct similarities on this scale are at least 2.5e-6
    apart (every student from 1 to 5 against every guide from 0 to 5), so no real difference is
    hidden. This is a rounding tolerance for the tie-break, not a scoring threshold; saw.js and
    scoring-config.js are unchanged.
- **Drafts never reach a student.** Three guards, each tested:
  - the database rules: a student or visitor reads approved guides only. The new
    `supabase/tests/15_unpublished_resources.test.sql` checks that the seed draft is hidden, and
    that a guide the office takes down, or the administrator edits, leaves the student's reads at
    once and comes back when approved again. rank-resources reads with the student's own token,
    so these rules apply to it too;
  - rank-resources asks only for approved guides and drops any row without `verified_at` before
    ranking. Its handler tests check that a draft and a taken-down guide are never ranked or
    listed, on both the ranked and the general basis;
  - e2e phase-06: the rank-resources answer has no 'Sleep and routine' id, and the page never
    shows it.
- **Waiting for the tables file (decision 1).** `docs/HingaWeb_Manuscript_Tables_8_and_10-22.md`
  is not in the repo, and a search of the usual folders found no copy. Two items wait for it:
  - the Table 8 test (R5, R2, R4, R1, R3 for check-in 1 (4,5,2,3); R3, R4, R5, R1, R2 for
    check-in 2 (2,2,5,3)) needs the R1–R5 topic vectors and approval dates from Table 8. It is
    in `cbf.test.js` as a `todo`, so every test run lists it until it is written;
  - the check of `src/config/field-sizes.js` against Tables 10–22.
- **Checks (2026-12-12):**
  - verify: 453 passed and 1 todo (the Table 8 test) in 66 files, plus lint, check:copy,
    check:colours, build, check:bundle. Phase 3 ended at 443; Phase 4 adds 10 (ranking 4,
    rank-resources 2, /resources 1, hotlines before the guides 3);
  - test:db 15 files, 296 tests PASS (the new file 15 included);
  - e2e, each phase on a fresh database (the mobile project skips the tests that add rows):
    phase-05 8 passed, phase-06 6 (with the draft-id and hotlines-first checks), phase-07 4,
    suggestions 5 (its /resources test now finds the guides by the list's name);
  - the rounding tolerance came after that e2e run. It changes none of the 1,250 orders of the
    seed and demo guides (all 625 check-ins, with and without the demo guides), so the run stands.

## Dec 2026 Phase 5: a timeline on each request, the SAW example, notify-crisis deleted, settings listed (branch dec2026-manuscript-update, 2026-12-12)

Source: the user's December 2026 plan, Phase 5, and decisions 4, 5 and 7.

- **Request timeline (decision 4).** The request page (`RequestDetailPage.jsx`) now ends with
  "Timeline", the request's audit trail, oldest first.
  - Each entry says what was done, then the staff name and the time: "Opened the request",
    "Status set to Reviewed", "Referred to IPBM (Institute of Psychiatric and Behavioral
    Medicine)", "Contact attempt recorded", "Follow-up date changed", "Office tag assigned".
  - The new status and the referral target come from `new_value` (fixed values only). Rows
    written before `new_value` existed read "Status changed" or "Referral recorded".
  - No student text: no note, name, section, adviser, or concern. The office tag's value is not in
    the trail either, so the timeline only says a tag was assigned.
  - It reads `staff_access_audit` with each row's staff name (`staff_accounts(display_name)`).
    Staff could already read both (Table 19 RLS), so there is no migration, grant, or policy
    change.
  - Every open writes an audit row, so the views are listed too, this one included.
  - It reloads after each save on the page (status, referral, contact attempt, follow-up), so a
    change shows at once. If it cannot load, it says so and offers "Try again".
  - An older test said the page never calls `from()`, to show that the note is read only through
    `open_support_request()`. It now checks that the only table the page reads is the audit
    trail, which keeps that point.
- **SAW example.** `saw.test.js`: (4,5,2,3) scores 4.0496 and is P1, with and without the gray
  zone (4(0.2616) + 5(0.4531) + 2(0.1182) + 3(0.1671)). It sits with the manuscript's other worked
  examples, which run while `PROVISIONAL` is true. saw.js and scoring-config.js are unchanged.
- **`notify-crisis` deleted (decision 5; team decision of 9 December: the crisis alert is on the
  crisis channel screen only).**
  - Deleted `supabase/functions/notify-crisis/` (the handler, its 6 tests, the entry point) and
    its `[functions.notify-crisis]` block in `supabase/config.toml`.
  - `supabase/functions/.env.example` keeps only `ALLOWED_ORIGIN`. The three gateway settings are
    gone, and so is `WEBHOOK_SECRET`: it only authenticated the database webhook that called
    notify-crisis, and nothing else reads it.
  - Runbook section 5 is gone, with the go-live line that pointed to it, so sections 6 to 8 are
    now 5 to 7. Older entries in this file keep the old numbers.
  - No migration called the function (the webhook was a manual runbook step), so the database is
    unchanged. The crisis channel's on-screen alert (Phase 08) is unchanged.
  - Kept: `scripts/check-bundle.js` still fails a build whose bundle contains one of the two old
    secret names. It is a guard and harms nothing.
  - The local `supabase/functions/.env` (git ignores it) still holds the old values. Nothing reads
    them now.
- **Settings listed (decision 7).** The root `.env.example` lists, with a one-line description
  each and no values: `VITE_DEMO_CONTENT`, `SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`, `SITE_URL`, and
  the five `PERF_*` names the performance check reads (`PERF_BASE_URL`, `PERF_STUDENT_EMAIL`,
  `PERF_STAFF_EMAIL`, `PERF_STAFF_PASSWORD`, `PERF_STAFF_TOTP_SECRET`).
  - `SITE_URL` is an Edge Function secret (`npx supabase secrets set`), and its line says so. It
    is not in `supabase/functions/.env.example`: an empty `SITE_URL=` there would replace the
    function's local default, `http://localhost:5173`.
  - Plan 10 also names `PERF_STUDENT_PASSWORD`. The check no longer reads it: students sign in
    with an emailed code since Phase 12.
- **Found, not changed (not in the plan).** The manual performance check
  (`e2e/phase-10/performance.spec.js`) counts /check-in as ready when "Save check-in" shows. Since
  Phase 13 that button is not on the first screen, and since Dec 2026 Phase 3 it is only on the
  review step, so the check would wait on /check-in until it times out. Waiting for the first
  question instead would fix it.
- Plan headers: 05 and 10 note the removal; 08 notes the timeline and the removal.
- **Checks (2026-12-12):**
  - verify: 452 passed and 1 todo in 65 files, plus lint, check:copy, check:colours (252 files),
    build, check:bundle. Phase 4 ended at 453; Phase 5 adds 5 (timeline 4, SAW 1) and removes
    notify-crisis's 6;
  - e2e, each phase on a fresh database (the mobile project skips the tests that add rows):
    phase-05 8 passed, phase-08 10 (the timeline after a status change and after a referral; the
    axe check after the third contact attempt now covers it), phase-09 6;
  - the local functions server now serves four functions: admin-accounts, evaluate-checkin,
    rank-resources, submit-support-request;
  - check:placeholders 27; `--strict` still refuses (six questions pending, scoring provisional,
    the assent wording not final);
  - no database change in this phase (test:db is unchanged).

## Dec 2026 decisions of 12 December: Table 8, field sizes, hotlines once, the referral target rule, log out, the performance check, push (branch dec2026-manuscript-update, user decision, 2026-12-12)

Source: the user's six decisions after the wrap-up.

- **1. Table 8 (commit 7055cbc, "Phase 4: Table 8 test").** The todo in `cbf.test.js` is now the
  manuscript's example, with the vectors and cosines the user gave: R1 (5,1,2,1), R2 (1,5,1,2),
  R3 (2,1,5,1), R4 (2,2,1,5), R5 (4,4,1,3).
  - Check-in 1 (4,5,2,3): R5 0.9869, R2 0.9043, R4 0.8168, R1 0.7821, R3 0.6355.
  - Check-in 2 (2,2,5,3): R3 0.9423, R4 0.7410, R5 0.7143, R1 0.6928, R2 0.6374.
  - Each cosine matches to 4 decimals (`toBeCloseTo(value, 4)`), and `rankResources` returns the
    five in that order. The code needed no change, and the tables file is no longer needed.
- **1. Field sizes (report only; nothing changed).** The sizes the user gave from Tables 10-22,
  against `src/config/field-sizes.js` and the local database (column types, CHECK rules, and the
  largest JSON each rule allows). 12 differ, 3 JSONB sizes have no rule but fit by design, and 13
  match or fit. The full table is in `docs/CHANGES_DEC2026.md` under "Field sizes".
  - `field-sizes.js` says its sizes come from the database rules "that implement the December 4
    data dictionary". For the 12 fields that differ, that is no longer true. The comment is left
    as it is until the sizes are decided.
- **2. Hotlines once, at the top.**
  - `SuggestedGuides` has a new `hotlines` prop (default true). The check-in's saved screen keeps
    it: there the guides' hotline card is the only copy.
  - Request-sent screen: its "Need help right now?" card now comes right after the confirmation,
    before any guides, and the guides leave out their own card. The card shows in every case, as
    before (with or without guides, while they load, if the ranking fails).
  - Student home: the landing page's "If you need help right now" section (hotlines, the office
    row, the emergency line) moves above the suggested guides, and the guides leave out their own
    card. It shows whether or not there are guides. The mood picker's "#help" link still finds it.
    `HelpPanel` itself is unchanged.
  - A visitor's home page is unchanged (the section stays lower down), so the public and offline
    tests that check it are unchanged. Not touched, as decided: the crisis screen, the referral
    directory, and the static hotline list in `src/content/directory.js` (bundled and cached for
    offline use).
  - Tests: each hotline's Call link appears exactly once on the check-in's saved screen, the
    request-sent screen (with and without guides), the student home (with and without a check-in),
    and a visitor's home. Three of these fail on the old code. The suggestions e2e checks the
    student home: the section above the guides, two Call links, no second card.
- **3. A referred request always names its target.**
  - First, the data. `supabase/seed.sql` has no referred request. `scripts/demo-seed.js` refers
    two, both with a target (`r2` guidance_office, `r5` ipbm), and nothing else in `scripts/`,
    `e2e/` or the functions writes `referred`. The local database had 2 referred requests, both
    with a target. No row broke the rule, so the migration went ahead.
  - `20261212000300_referred_needs_target.sql` adds exactly the approved rule, as
    `support_requests_referred_needs_target`:
    `CHECK (status <> 'referred' OR referred_to IS NOT NULL)`. It closes two gaps: the Phase 14
    trigger refused only the move into `referred` without a target, so a later change could
    clear the target, and inserts were never checked.
  - `supabase/tests/16_referred_needs_target.test.sql` (9 tests): the rule's exact text; an
    insert without a target is refused (23514, naming the rule) and one with a target is
    accepted; guidance refers to IPBM; clearing the target while referred is refused; changing
    the target is allowed; resolving keeps the target; a request resolved without a referral
    needs none. With the rule dropped, 4 of the 9 fail.
  - One test fixture broke the rule: `08_queue_load.test.sql` inserted 500 referred load-test rows
    without a target (fictional, rolled back). They now name `guidance_office`. Not seed or demo
    data.
  - Added to "Manuscript updates needed" (Table 11).
- **4. Log out.** journal_lock() still runs before Supabase Auth signs out.
  - The detour: the layouts used to call `signOut()`, then `navigate('/')`. `signOut()` cleared
    the account at normal priority, and react-router applies a navigation as a React transition,
    which comes later. So the protected screen's guard saw the signed-out user first and sent them
    to /login. A new unit test shows it on the old code: the app passes through /login, then ends
    on the home page.
  - Now `signOut({ then })` (AuthProvider) runs journal_lock(), then the Supabase sign-out, then
    clears the account and calls `then` (the navigate call) inside one `startTransition`. React
    gives both updates the same transition, so they land together: the protected screen stays up
    until the home page is ready. No guard sees a signed-out user on a protected screen (no
    /login), and no screen renders without its account (no error, no flash).
  - Our own sign-out's `SIGNED_OUT` event is skipped in the auth listener while `signOut()` runs:
    that clear would come separately, at normal priority, and could reach the guard first. A
    sign-out from another tab still goes through the listener; a test covers it.
  - Going home first (before the sign-out) would also avoid /login, but it would show the
    student's own home for a moment, with their guides and a ranking call, before the visitor home.
    So the order is lock, sign out, then home, as one step.
  - Callers: the student header and menu, and the waiting-for-consent page (home), and the staff
    header (staff sign in). Without `then` (the sign-in pages' wrong-account sign-out, the staff
    idle timeout) the account clears at once, as before.
  - Tests: `src/lib/auth/logOut.test.jsx` (the real AuthProvider, guards and layouts in a router):
    a student logs out of a protected screen and lands on the home page, never on /login, with
    journal_lock() before the sign-out; staff land on the staff sign in; a sign-out from another
    tab still clears. The phase-02 and phase-06 e2e tests now require the home page (its heading,
    the `/` address) and no visit to /login, where they used to accept either.
- **5. Performance check** (`e2e/phase-10/performance.spec.js`).
  - The check-in counts as ready when the review step's "Save check-in" shows. The check answers
    each question as a student would (`answerCheckin`) and does not save. It also logs the time
    to the first question.
  - New, LOCAL stack only: `PERF_LOCAL_CODES=1` reads the student's emailed code from the local
    Mailpit instead of waiting for it to be typed (in `.env.example`).
  - The first run stopped after the check-in missed its target: the file ran in serial mode, so
    Resources and the queue were never measured. The targets are now soft checks
    (`expect.soft`), and serial mode is gone (each test signs in on its own). One run now
    measures every view, and any miss still fails the run.
  - Run once on the local stack: the production build served with brotli compression by a small
    Node server (built-ins only, outside the repo), the local Supabase, and the demo data.
    Medians of 5 visits:
    - Where to get help: first paint 2.83 s, usable 2.86 s (both met).
    - Check-in: first paint 3.27 s (missed). The review step's Save comes at 5.79 s (missed),
      and the first question at 3.35 s.
    - Resources: first paint 3.24 s (missed), usable 3.87 s (met).
    - Guidance queue: first paint 3.64 s (missed), usable 4.37 s (met).
  - The signed-in views show only a text-less placeholder until `my_account()` answers (one more
    400 ms round trip), which likely explains their later first paint. No app change was made;
    the official numbers need a deployed preview.
- **6. Push.** The branch is pushed to `origin/dec2026-manuscript-update`. `main` is unchanged,
  and there is no pull request.
- **Checks (2026-12-12, on f3135dc):**
  - verify: 460 passed in 66 files (the Table 8 todo became 2 tests; +3 hotline tests; +3
    log-out tests), plus lint, check:copy, check:colours (254 files), build, and check:bundle
    (287.6 to 293.2 KB per core view);
  - test:db: 16 files, 305 tests, PASS (the queue at pilot scale answers in 49 ms);
  - e2e, each phase on a fresh database: 90 passed (02 30, 03 16, 04 5, 05 8, 06 6, 07 4, 08 10,
    09 6, suggestions 5);
  - in the full run, phase 02's /login accessibility check failed once and passed on the
    rerun (30 of 30). axe started during the 150 ms page fade-in (`animate-page-in`, Main.jsx),
    so text read in blended colours (e.g. ink at 3.78:1). It passed on mobile in the same run.
    The file (`e2e/phase-02/a11y.spec.js`) is unchanged: its fix (wait for the fade before the
    scan) is outside the specs cleared for race fixes. Raised here instead;
  - check:placeholders 27; `build:pilot` still refuses.

## Deploy D2 (12 December): field sizes, the push to hingaweb-staging, the staging demo data (branch dec2026-manuscript-update, user decision, 2026-12-12)

Source: the user's message after the two CLI logins: decisions 1 to 4, then "Go".

- **Logins.** `npx supabase projects list` lists hingaweb-staging (`tjlxojwqjjgomgeglxdf`), and
  `npx vercel whoami` answers. The repo is linked to hingaweb-staging (`supabase/.temp`, which git
  ignores). Nothing ran against the account's other project.
- **1. Protocol step and resource link (9ad0940).**
  - `crisis_items_protocol_ref_max` and `crisis_events_protocol_ref_max`:
    `CHECK (char_length(protocol_ref) <= 500)`. CHECK rules, not a type change, so the
    `crisis_channel` view, which reads `crisis_events.protocol_ref`, is untouched. An event's step
    is copied from its item, so the event's rule never refuses a crisis event.
  - Reference page: "Protocol step" is a text box (3 rows) that stops at 500 characters, with the
    shared count ("26 of 500 characters") read together with the hint.
  - `resources.url` is VARCHAR(500). Its two checks (https only; a published resource needs a link)
    carry over. The resource form refuses a longer link with "Use a link of 500 characters or
    fewer." It checks instead of setting `maxLength`, so a pasted link is never cut short without a
    word.
  - Added to "Manuscript updates needed" in `docs/CHANGES_DEC2026.md`.
- **2. The 1 KB crisis copy (9ad0940).**
  - No rule on `crisis_events.disclosed`: a crisis event must never be refused (2.1.6.4.7). The
    database test checks that no rule on `crisis_events` mentions it.
  - Instead, a byte limit on each profile field the copies hold: `students_full_name_bytes` 360,
    `students_section_bytes` 180, `students_class_adviser_bytes` 360. Each counts
    `octet_length(to_jsonb(field)::text) - 2`: the UTF-8 bytes of the value as a JSON string,
    without its quotes, which is how the copies hold it. A hidden control character counts as its
    6-byte escape.
  - Why these numbers: 3 bytes for each character the form allows. The form counts UTF-16 units,
    and a printable character takes at most 3 bytes per unit (a 4-byte symbol uses 2 units). So any
    name typed within its character limit fits. Only hidden characters, or a sign-up made outside
    the form, can reach the limit. A crisis copy is then at most 72 + 360 + 180 + 360 = 972 bytes
    as text (988 as stored), and a support request's copy at most 1,020.
  - Sign-up counts the same way (`disclosedBytes` in `field-sizes.js`) and shows a plain message
    for each field, for example "Type your full name again instead of pasting it. It has hidden
    characters that make it too long to save."
  - `support_requests_disclosed_max_2kb`: `CHECK (octet_length(disclosed::text) <= 2048)`, as
    planned.
  - Checked first: no seed, demo or test row breaks a new rule. The longest profile among them is
    15 bytes, and the longest protocol step 73 characters.
  - `supabase/tests/17_field_sizes.test.sql` (25 tests): each rule's exact text; a 500-character
    link and protocol step are accepted and 501 refused; the largest profile the database accepts
    (120, 60 and 120 three-byte characters) signs up, records a crisis event whose copy is 972
    bytes, and sends a support request whose copy is 1,020 bytes; "Ana" plus 59 hidden characters
    is accepted (357 bytes) and plus 60 refused; 91 four-byte symbols in a name and 46 in a section
    are refused; the 2 KB rule accepts 2,048 bytes and refuses 2,049.
  - Unit tests: `field-sizes.test.js` (new), `schemas.test.js` (+2), `reference.test.jsx` (+1),
    `resources-admin.test.jsx` (+1).
  - The `field-sizes.js` header no longer says its sizes come from the December 4 dictionary. The
    entry above left it until the sizes were decided.
- **D2: the dry run, then steps 4 to 6 without a stop.**
  - `npx supabase db push --linked --dry-run` listed exactly the 19 local migrations,
    `20261010000100` to `20261212000400`.
  - Step 4: `npx supabase db push --linked` applied all 19. `npx supabase migration list --linked`
    shows the same 19 on both sides.
  - Step 5: the four Edge Functions (`admin-accounts`, `evaluate-checkin`, `rank-resources`,
    `submit-support-request`) deployed to hingaweb-staging with `npx supabase functions deploy`.
    All four are ACTIVE, with JWT verification on.
  - Step 6: `ALLOWED_ORIGIN` and `SITE_URL` set to `https://hingaweb-staging.vercel.app` with
    `npx supabase secrets set`. Both are public addresses. No key was set, printed or stored.
  - The alias (decision 4): before step 6, `https://hingaweb-staging.vercel.app` answered 404
    `DEPLOYMENT_NOT_FOUND`, and no project in the Vercel account uses the name, so it is free as
    far as can be seen from outside. Vercel confirms it only when D3 assigns it. If Vercel refuses,
    the address becomes `hingaweb-staging-deraj2.vercel.app`, in the secrets, the Supabase URLs and
    the CSP alike.
  - CORS: a preflight to `rank-resources` from the alias gets
    `Access-Control-Allow-Origin: https://hingaweb-staging.vercel.app`. From any other origin it
    gets the same header, which the browser refuses.
- **RLS check (read only).**
  - `npx supabase db diff --linked --schema public` and the schema dump: the 35 policies and the
    rights of `anon` and `authenticated` are the same as in the local schema the tests run on.
  - One difference: on the hosted project, `service_role` has fewer rights. It cannot run the
    journal functions, `publish_resource` or `unpublish_resource`; it can only read
    `crisis_channel` and `support_queue`; and it cannot write `journal_unlocks`. No Edge Function
    uses these, so the app is not affected. The cause: the hosted default privileges give a new
    table to the API roles without SELECT, INSERT, UPDATE or DELETE, unlike the local stack. A
    future migration must grant every right it needs explicitly, as the existing ones do for
    `anon` and `authenticated`.
  - Anonymous probe with the publishable key (held in memory, never printed): every table and view
    refuses (401, permission denied) except `resources`, whose policy shows published guides to
    anyone (no rows yet). From the dump, the only function an anonymous visitor may run is
    `valid_resource_attributes`.
- **MFA check.**
  - Structure, on the hosted schema: 22 of the 35 policies let staff in, all through
    `is_guidance()`, `is_admin()` or `is_staff()`, and both role checks require `is_aal2()` (a
    session verified with the authenticator code). The other 13 cover a student's own rows,
    published resources, and a staff member's own account row.
  - Live: this needs the demo staff accounts, so `staging-seed.js` runs it right after the load.
    Guidance with only a password must see 0 requests and 0 crisis events, and with the code, all
    of them.
- **3. The staging demo data runner (08ec6a6).** Not run on staging: the user runs it.
  - `scripts/staging-seed.js` is described in `docs/demo.md`, section 3.
  - The demo records moved from `demo-seed.js` into `scripts/demo-data.js`, which both scripts use.
    `demo-seed.js` keeps its local-only guard and its psql path. The old and the new
    `demo-seed.js`, each on a fresh reset, give the same rows in all 13 tables they touch (random
    ids, times and password hashes normalised).
  - Before writing it, the staging project was checked read only: `postgres` may insert into
    `auth.users` and `auth.identities`, act as `authenticated`, owns `public.checkins` (needed to
    pause its stamp trigger while the backdated rows go in), and may use `pgcrypto`; `auth.users`
    and `auth.identities` have the same 44 columns as locally. The real CLI writes only the JSON to
    stdout; its notices go to stderr.
  - Rehearsed on the local stack, on an empty database (`db reset --local --no-seed`), with a stand-in
    for the CLI: `projects list` answers as hingaweb-staging, and `db query` runs on the local
    database as one query, as the Management API does. Results:
    - three addresses, an `example.test` address, and a repeated address are refused before
      anything is written;
    - with an error forced just before the commit: "rolled back; nothing was saved", the passwords
      file removed, the database still empty;
    - the full run: one transaction, 16 students (the 14 demo students and 2 testers), and the MFA
      check gives 0 and 0 with a password, 8 requests and 2 crisis events with the code. Against
      the local demo data, the only differences are the 2 testers with their 4 consent records, no
      student password, and "(demo)" in the staff names;
    - local Auth: each staff account signs in with its new password (an aal1 session), the seed
      password fails for staff and students, and a tester can ask for an emailed code;
    - a second run is refused, first by the passwords file, then by the data.
  - The rehearsal found one bug, fixed before the commit. If the CLI's answer could not be read
    after a successful commit, the script said "rolled back" and deleted the passwords file, which
    would have left staging with passwords nobody has. Now any failure makes it ask the database
    whether the load is there. The passwords file is deleted only if the database is empty, and
    kept, with an explanation, if the database cannot be asked.
- **Checks (2026-12-12, on 08ec6a6):**
  - verify: 469 passed in 67 files (+9: the byte count and the arithmetic, sign-up, the protocol
    step, the resource link), plus lint, check:copy, check:colours (256 files), build, and
    check:bundle (287.8 to 293.4 KB per core view);
  - test:db, on the plain seed: 17 files, 330 tests, PASS (+25: `17_field_sizes.test.sql`). Run it
    after a reset: with the demo data loaded, some files fail because they expect the plain seed's
    rows;
  - e2e, each phase on a fresh database: 90 passed (02 30, 03 16, 04 5, 05 8, 06 6, 07 4, 08 10,
    09 6, suggestions 5). Phase 02's accessibility check passed on the first run this time.
- **Stopped before the demo data**, as asked. Waiting on the user: the dashboard steps
  (`docs/deploy/supabase-dashboard-steps.md`) and running `node scripts/staging-seed.js`.

## Deploy D3 (13 December): the staging site on Vercel (branch dec2026-manuscript-update, user decision, 2026-12-13)

Source: the user's "Go for D3" message.

- **Project and link.** `npx vercel project create hingaweb-staging` (scope `deraj2`), then
  `npx vercel link --yes --project hingaweb-staging`. No Git repository is connected, so a push
  deploys nothing, and production stays blocked by `build:pilot` (below).
  - `vercel link` also downloaded a short-lived `VERCEL_OIDC_TOKEN` into `.env.local`, and added
    `.vercel` and `.env*` to `.gitignore`. `.env.local` was not opened: `scripts/demo-seed.js`
    still found its local `VITE_SUPABASE_URL`, so the CLI added a line instead of replacing the
    file. `!.env.example` keeps the example files in git.
- **Uploads.** Vercel CLI deploys upload the folder and do not leave out git-ignored files. The new
  `.vercelignore` lists `.env*` (including `supabase/functions/.env`), `.dev-totp.json`,
  `.staging-accounts.json`, `.vercel` and `supabase/.temp`. `npx vercel deploy --dry` listed 372
  files, none of them these.
- **CSP (ec91f9c).** `connect-src` allows only `https://tjlxojwqjjgomgeglxdf.supabase.co` and its
  `wss://` address, instead of any `*.supabase.co`. In a browser on the staging page, a request to
  hingaweb-staging's Supabase goes through, and one to another Supabase project is refused by the
  CSP.
- **Preview protection off.** Vercel Authentication was on ("standard") for the new project. It is
  now off, with `npx vercel project protection disable` (`--vercel-authentication`), and password
  protection is off.
- **Environment variables, Preview only:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
  (piped from the Supabase CLI to the Vercel CLI and never printed; the helper refuses anything but
  exactly one `sb_publishable_` key) and `VITE_DEMO_CONTENT=true`. Nothing for Production or
  Development.
  - Why `VITE_DEMO_CONTENT=true`: staging is public, and with the flag off the landing page, /help
    and the crisis screen show `[[GUIDANCE:hotline_1_number]]` instead of a number to call. With it
    on, the two hotlines are real public lines (NCMH Crisis Hotline, 911), and the office details
    fit the demo records. Production never gets it: it is not set there, and `build:pilot` refuses
    it.
  - The catch: the office details are fictional (`000` numbers, `example.org` emails, a made-up
    room), and only the person's name says "Sample". Someone who finds staging could take them as
    real.
- **Deploy.** The first `npx vercel deploy --yes --logs` became a production deployment (the
  project's first). `vercel-build: production -> build:pilot` refused it (25 placeholders, the
  provisional scoring values), so nothing was published; it stays in the list as Error. The second,
  `npx vercel deploy --yes --logs --environment preview`, built with
  `vercel-build: preview -> build` and is READY: `hingaweb-staging-jtxes85oq-deraj2.vercel.app`.
- **Alias.** `npx vercel alias set` on that deployment with `hingaweb-staging.vercel.app` was
  accepted, so the fallback address is not needed. `ALLOWED_ORIGIN`, `SITE_URL` and the dashboard
  doc stay as they are.
- **Node.js.** The new project defaulted to 26.x; it is now 24.x, as in `package.json`.
- **Checks on https://hingaweb-staging.vercel.app (12 of 12 passed):**
  - the landing page loads (HTTP 200, "A private place to check in with yourself.");
  - with the network blocked after the service worker took over, /help shows "Crisis hotlines,
    available 24 hours", the not-for-emergencies notice, and the NCMH and 911 lines with their call
    links, and / shows "If you need help right now";
  - the staff login page loads (HTTP 200, "Guidance office sign in", email and password fields);
  - on /, /staff/login and /help: the narrowed CSP, X-Content-Type-Options, X-Frame-Options,
    Referrer-Policy, Permissions-Policy, Cross-Origin-Opener-Policy and Strict-Transport-Security;
  - no CSP errors in the browser, and no request to any origin but the site and hingaweb-staging;
  - all 44 JavaScript files (lazy chunks included): the staging URL and the publishable key; no
    secret key, no `service_role`, no JWT, no local stack address. The bare prefix `sb_secret_`
    appears once, in supabase-js's key-type check, which `check-bundle.js` also allows.
- **Not changed, raised instead:**
  - There is no `X-Robots-Tag` and no real `robots.txt` (the SPA rewrite answers /robots.txt with
    the page), so search engines can index the public staging site. A `noindex` header needs a
    decision, because `vercel.json` is shared with the future production site.
  - Local and staging both sign user tokens with ES256. The functions keep `verify_jwt` on, and the
    local e2e flows pass that way. D5's signed-in smoke test confirms it on staging.
- **Stopped** before the seed, as asked. Next for the user: the Site URL and redirect URLs (section
  1 of `docs/deploy/supabase-dashboard-steps.md`), then the seed script.

## Deploy D3 follow-up (13 December): noindex, sample labels, hotlines by network (branch dec2026-manuscript-update, user decision, 2026-12-13)

Source: the user's message after D3 (decisions 1 to 4).

- **Seed state, checked read only.** The message says the seed is done and both staff accounts have
  authenticators, but its count and MFA lines were left blank. A read-only query on hingaweb-staging
  found 1 account (a student with a real inbox, created 12 December 16:42 UTC and signed in 29
  seconds later), 0 staff accounts, 0 resources, 0 crisis items and no authenticator.
  `.staging-accounts.json` does not exist. So the seed has not loaded: its guard refuses a project
  that already has an account ("hingaweb-staging already has accounts or reference data"). Raised
  with the user; nothing on the hosted project was changed.
- **Decision 1, noindex (4c6efda).** `vercel.json` sends `X-Robots-Tag: noindex` only when the host
  is `hingaweb-staging.vercel.app` (a `has` rule on the host), so a production address is not
  affected. Vercel already sends the same header on each deployment's own address.
- **Decision 2, sample labels (4c6efda).** In `src/content/demo-content.js`, every fictional office
  detail ends with a label: the phones and emails "(sample, not a real contact)", the room
  "(sample, not a real room)", the hours "(sample, not the real hours)", then "Sample Guidance
  Associate (not a real person)" and "Sample Psychology Clinic (not a real clinic)". The hotlines
  carry no label. This reverses the 11 October request that dropped "(sample)" from these values.
  Local demos and screenshots use the same file, so they show the labels too.
  - Not labelled: the role title "Guidance Associate", the IPBM description (IPBM is real) and "the
    school IT office" on the staff authenticator page. None of them is a contact detail.
- **Decision 3, hotlines by network (4c6efda).** Demo mode lists the NCMH Crisis Hotline once per
  number, each with its own Call button: 1553 (landline, toll-free nationwide), 0917 899 8727
  (Globe/TM), 0919 057 1553 (Smart/TNT), then the National Emergency Hotline, 911, which stays the
  one emergency line. The NCMH note is now "Crisis support, 24/7", because the old "Free, 24/7,
  nationwide" does not hold for the mobile numbers.
  - How: `directory.js` takes the demo hotline list whole (four entries) instead of filling the two
    placeholder entries field by field. No component changed. With the flag off, the hotlines, the
    office, the specialists and the referral targets are the same as before (compared as JSON). The
    placeholders are unchanged; `docs/placeholders.md` only has new line numbers.
  - The static offline content is this same directory, bundled and precached by the service worker,
    so the new lines show with no network.
  - Bundle: a shared label constant inside template strings stayed in the flag-off bundle, so every
    demo value is now a plain string. A build with `VITE_DEMO_CONTENT=false` contains none of the
    demo values.
- **Decision 4.** The failed production deployment stays. The user deletes the `VERCEL_OIDC_TOKEN`
  line from `.env.local` themselves.
- **Note: `.env.local` turns demo content on.** `check-placeholders.js` reports `VITE_DEMO_CONTENT`
  as "true" in `.env.local` (the file was not opened). So a plain local build, the dev server and
  the unit tests use the sample values. `docs/demo.md` suggests `.env.demo.local` with
  `--mode demo` instead. Not changed: it is the user's file.
- **Tests.** The new `src/content/demo-content.test.js` (6 tests) checks the four lines, that no
  hotline says "sample", that every fictional detail does, that dial values are digits only, and
  the directory with the flag on and off. `npm run verify`: 475 tests in 68 files, plus lint,
  check:copy, check:colours, build and check:bundle. e2e phase 03 on a local demo build: 16 passed
  (offline hotlines, axe on /, /guides and /help, no horizontal scrolling on phones).
- **Redeploy.** `npx vercel deploy --yes --logs --environment preview` built as a preview
  (`vercel-build: preview -> build`) and is READY: `hingaweb-staging-c7f47an1h-deraj2.vercel.app`.
  `npx vercel alias set` moved `hingaweb-staging.vercel.app` to it.
- **Checks on https://hingaweb-staging.vercel.app:** the 12 quick checks of D3 passed again. The
  bundle check now reads all 44 JavaScript files itself, and the hotline checks cover the four
  lines: with the network blocked, /help and / show each number with its network label and its
  call link. Four more checks passed: `noindex` on /, /help, /staff/login, /sw.js and a script; the
  eight fictional details on /help each say they are a sample; no hotline does; no horizontal
  scrolling at 390 px on / and /help.
- **Raised, not changed:** the sample clinic's description says "psychological assessment".
  check:copy does not read the demo file, and "assessment" is on its list of words kept out of
  student copy.

## Deploy D4 (13 December): keep-alive, restore test, runbook, uptime monitor (branch dec2026-manuscript-update, user decision, 2026-12-13)

Source: the D1 plan and decision 4 of 12 December ("no backup workflow on GitHub ... add the
restore-into-the-local-stack script and test it ... The upload destination stays a TODO").

- **Keep-alive: the workflow is unchanged, but it is off and was failing.** `keep-alive.yml` is the
  same on `main` and on this branch. GitHub's public API (read only, no login) shows that its daily
  runs on `main` failed from at least 2 to 10 December in the step "Query the database once" with
  exit code 3 (curl: malformed address), and that its state is now `disabled_inactivity`: GitHub
  turned it off after 60 days without activity on `main`. So nothing pings hingaweb-staging today.
  Exit code 3 means both secrets exist (the empty check passed) but one of them is not a clean
  value. Secret values cannot be read, so the user sets both again and enables the workflow.
- **Restore into the local stack: new `scripts/restore-local.js` (`npm run restore:local`).** It
  takes a `.hwbak` made by `scripts/backup.js` and the passphrase in `BACKUP_PASSPHRASE`, and
  refuses without `--yes`. It takes no connection string: it reaches only this repository's local
  database container, through `docker exec`. It decrypts in memory, runs
  `supabase db reset --local --no-seed`, then loads `data.sql` in one transaction with triggers
  off, after emptying the tables it fills, as `supabase_admin` (the local superuser). Last it
  compares every table's row count with the backup, and the backup's public tables with the local
  ones. It prints psql errors without row contents.
- **Restore test.** `scripts/restore-local.test.js` (7 tests) covers the parsing, the SQL, the
  error scrubbing and the refusal without `--yes`. End to end on the local stack (demo data only):
  `backup.js` made a backup of the local database with a throwaway passphrase that was never
  printed. With a wrong passphrase the restore stopped and the local data stayed as it was. With
  the right one it passed: 52 of 52 tables with the same rows, the same 14 public tables, no roles
  to create. Afterwards every local table had the same row count as before the backup, and the
  seeded guidance account still signed in with its authenticator factor in place. Run twice, the
  second time after the CLI call moved from `npx` to Node directly (no shell, no warning).
- **Runbook (`docs/runbook.md`).**
  - Section 1: the workflow runs from `main` only; the exact secret format; exit code 3; how to
    enable it again after GitHub turns it off; the uptime monitor also keeps the project awake.
  - Section 2: manual, on the custodian's computer, pilot project only (staging holds demo data).
    Upload destination TODO: until the school names its storage, the encrypted files stay in one
    folder on the custodian's computer. Clear the PowerShell variables afterwards. The date in the
    file name is UTC. Run the restore test after the first backup.
  - Section 3: the restore test runs in the local stack instead of a throw-away hosted project.
    The psql steps stay, for a real recovery into a new project.
  - Section 4 points to the uptime monitor doc.
- **Uptime monitor (`docs/deploy/uptime-monitor.md`).** Two checks every 5 minutes: the site's /help
  and the database's REST address with the publishable key, as a header or as `&apikey=` in the
  address. Both ways were tested on staging: HTTP 200 with the key, 401 without it. No secret in a
  monitor, no public status page, the monthly uptime of each check, target 99.0 %.
- **verify:** 482 tests in 69 files, plus lint, check:copy, check:colours, build and check:bundle.
- **Raised, not changed:** `backup.js` runs `npx` through a shell on Windows, so Node 24 prints a
  deprecation warning during each backup. It is harmless, and `restore-local.js` avoids it.
- **Stopped before committing**, as planned: the workflow and its secrets are shown to the user
  first.

## Deploy D4 follow-up (13 December): demo content in the copy check, backup without a shell, the demo flag file, the monitor's addresses (branch dec2026-manuscript-update, user decision, 2026-12-13)

Source: the user's four notes after D4, and one gap found while doing them (the monitor's
addresses).

- **Sample clinic description.** "Private counselling" (`src/content/demo-content.js`). The old
  text, "Private counselling and psychological assessment", used a word the student copy rules ban.
- **check:copy reads the demo content.** `scripts/check-copy.js` checks `DEMO_SITE` and
  `DEMO_DIRECTORY` with the same rules as the student copy and reports them as `[demo]`; its OK
  line now ends "demo content". `flatten()` in `scripts/lib.js` goes into lists of objects, such as
  the hotline list, which it used to turn into "[object Object]", so nothing in them was checked.
  Before the description changed, the check failed on `demo.directory.external.description`
  (`/\bassessments?\b/i`). Two new tests in `scripts/checks.test.js`. The English, Cebuano and
  Tagalog copy still pass with the deeper `flatten()`.
- **backup.js calls the CLI directly.** Like `restore-local.js`, it runs
  `node_modules/supabase/dist/supabase.js` with Node and no shell, so Node 24 prints no deprecation
  warning. It also closes a gap: through the Windows shell, a database password with a character
  such as `&` or `%` could have broken the dump command. The end-to-end local test ran again (demo
  data only, a throwaway passphrase never printed): backup made; a wrong passphrase refused, local
  data untouched; restore passed, 52 of 52 tables; afterwards every local table had the same row
  count as before. No warning in the output.
- **Demo flag file.** `.env.demo.local` now holds the one line `VITE_DEMO_CONTENT=true`. Git
  ignores it and `.vercelignore` keeps it out of uploads. `--mode demo` reads it, and it wins over
  `.env.local`: with the line set to `false`, a `--mode demo` build had no demo text although
  `.env.local` still turns demo mode on; with `true`, the demo text was there. Until the user
  removes the line from `.env.local`, plain `npm run dev`, `npm run build` and the unit tests still
  use the sample content. While `.env.demo.local` holds the line, a local `npm run build:pilot`
  refuses, as `docs/demo.md` ("Safety") now says.
- **Staging still builds with demo content.** Vercel builds read the flag only from the project's
  Preview variable; no `.env` file is uploaded. Redeployed from 44bd206
  (`hingaweb-staging-48lwka0g5-deraj2.vercel.app`, `--environment preview`) and the alias
  reassigned: the 12 quick checks passed, and so did the 5 checks for the 13 December changes,
  including "Private counselling" on /help.
- **Sample labels kept.** `docs/demo.md` says that new screenshots show them.
- **Uptime monitor: the addresses the D4 plan named.** The plan asked for the student check-in and
  the guidance dashboard; the D4 doc checked `/help`. It now has three checks: `/check-in`,
  `/staff/queue` and the database. Both pages answer HTTP 200 with the app's page (title
  `HingaWeb`); the browser does the sign-in, so a monitor does not need to. Runbook section 4 and
  CHANGES follow.
- **verify:** 484 tests in 69 files with all its checks, twice: as is, and with
  `VITE_DEMO_CONTENT=false` (the state once the line leaves `.env.local`), where the build had no
  demo text.

## Deploy D5, part 1 (13 December): what ran on the staging site before the demo data (branch dec2026-manuscript-update, 2026-12-13)

Source: the D5 plan and decision 5 of 12 December. The demo data is still not on hingaweb-staging
(one account, the test student who signed up on their own; no staff, no resources), so the
signed-in checks wait. Everything below is read only.

- **Compressed size of each core view, as the staging site serves it.** The same files as
  `check:bundle` (each view's scripts and styles from the build manifest, plus the Inter Latin
  font), plus the page itself, fetched with the Accept-Encoding a current Chrome sends:

  | View                  | As downloaded | gzip only | Budget 500 KB |
  | --------------------- | ------------- | --------- | ------------- |
  | Check-in              | 295.2 KB      | 290.6 KB  | met           |
  | Resource list         | 296.7 KB      | 292.0 KB  | met           |
  | Where to get help     | 295.2 KB      | 290.6 KB  | met           |
  | Guidance request list | 301.9 KB      | 297.2 KB  | met           |

  Vercel compresses on the fly with a fast brotli setting, so several files come out a little
  larger than with its gzip, and files under about 1 KB are sent uncompressed. At brotli's highest
  setting the same files would be 254.1 to 259.0 KB.

- **Performance, the public view.** `e2e/phase-10/performance.spec.js` against
  <https://hingaweb-staging.vercel.app> (throttled profile, median of 5): Where to get help, first
  contentful paint 3.26 s (target 3 s, missed), usable 3.47 s (target 5 s, met). The five visits
  agree within 170 ms. The local run gave 2.83 s.
  - Cause, with evidence: the page's HTML holds only an empty `<div id="root">`, so nothing paints
    until the app's scripts have downloaded and run. Those files are 295.2 KB as Vercel serves
    them, against 254.1 KB in the local run, whose server used brotli's highest setting. The 41 KB
    more take 0.33 s at 1 Mbps, which accounts for most of the difference. The Supabase client
    (56 KB) is among them, preloaded on the public pages too.
  - Following decision 5, no app code is changed. The signed-in views are measured next; the
    cause and the smallest fix are proposed once all four views are measured.
- **RLS check (as in D2, read only).** The hosted public schema is identical to the D2 dump.
  Against the local schema the tests run on: the same 35 policies, RLS on all 14 public tables, and
  the same 125 grants and revokes for `anon`, `authenticated` and PUBLIC. `service_role` differs as
  D2 found. The anonymous probe with the publishable key (held in memory, never printed): every
  table and view refuses (401, permission denied) except `resources` (0 rows: nothing is published
  before the demo data). The only function an anonymous visitor may run is
  `valid_resource_attributes`. The live MFA check runs with the demo data.
- **ES256 and verify_jwt, as far as they can be seen without a user.** hingaweb-staging signs user
  tokens with ES256 (its JWKS holds one EC key). All four functions are deployed with `verify_jwt`
  on, and the gateway refuses a call without a token (401, `UNAUTHORIZED_NO_AUTH_HEADER`). The
  smoke test shows whether it accepts a real ES256 user token: the check-in calls
  `evaluate-checkin`, and /resources calls `rank-resources`, with the signed-in student's token.
- **New `scripts/staging-smoke.js`: the smoke test and the signed-in performance views in one
  run.** The person running it types every email address, password and code into the browser
  window; the script never reads or prints them, and its report in `test-results/` holds none of
  them.
  - Steps: the public landing page; the hotlines on /help with the network blocked; the student's
    emailed code; the performance of check-in and resources (the method of the performance spec);
    a calm check-in, with `evaluate-checkin` answering 200; /resources, with `rank-resources`
    answering 200; the journal's own emailed code; guidance with password and authenticator code;
    the performance of the queue; the queue's rows; a crisis item ticked by the test student
    reaching the open dashboard, then acknowledged and resolved.
  - It writes one check-in, one journal unlock and one crisis event, so it refuses every site but
    hingaweb-staging and localhost.
  - Rehearsed twice on the local stack (`--local-codes`): every step passed except the timings,
    which mean nothing there because `vite preview` does not compress. The crisis alert reached
    the open dashboard within a second.
- **Seen on the way:** Vercel serves the build manifest (`/.vite/manifest.json`). It holds file
  names only, which the scripts show anyway.
- **Keep-alive:** still `disabled_inactivity`, no run since 10 December.

## Deploy D5, part 2 (13 December): the self-registered account removed, the demo data loaded, the demo accounts doc (branch dec2026-manuscript-update, user decision, 2026-12-13)

Source: the user's request of 13 December ("I want working demo accounts on staging"). It approved
deleting the one self-registered account on hingaweb-staging, and loading the demo data.

- **Before deleting (read only).** hingaweb-staging had exactly one account: a student, not staff,
  who signed up through the site on 12 December. It had 0 support requests, 0 crisis events, 0
  check-ins, 0 consent records, no authenticator, and one sign-in identity.
- **Deleted** through the linked CLI (`supabase db query`: no database password, no API key), by
  its id, in one statement that deleted only while it was still the only account and had no staff
  row, support requests or crisis events. Its identity and its student row went with it, and the
  project then had no accounts. Nothing else was deleted.
- **Test student addresses.** The request still had placeholders. Asked, the user chose one test
  student: the address of the deleted account. It was passed only as a variable on the seed
  command, never written to a file.
- **Demo data loaded** (`node scripts/staging-seed.js`, through the linked CLI, in one
  transaction): 15 students (1 test student, 14 fictional), 2 staff accounts, 8 support requests,
  2 crisis events, 12 resources (11 published, "Sleep and routine" waiting for approval) and 3
  crisis items. The staff passwords are only in `.staging-accounts.json` (git ignores it); they
  were not printed.
- **MFA check:** with only the password, guidance sees 0 requests and 0 crisis events; with the
  authenticator code, 8 requests and 2 crisis events. OK. A separate read-only check gave the same
  counts, no account with the local seed password, and no staff authenticator yet.
- **New `docs/deploy/demo-accounts.md`.** One row per account to test (guidance, administrator, the
  test student): how each signs in and which screens to try. Then the note that the
  `@example.test` students cannot sign in, how to add the authenticator, and a 10-step test script
  for the December 16 demo. No passwords. The test student's address is not in it: the repository
  is public, and the D2 rule keeps test addresses out of files. The user has the address.
- **Waiting on the user:** add the authenticator on both staff accounts, then sign in once as the
  test student.

## Deploy D5, part 3 (13 December): two more test students, simpler staff passwords (branch dec2026-manuscript-update, user decision, 2026-12-13)

Source: the user's requests of 13 December, after the demo data was loaded.

- **Staff passwords changed.** The user asked for passwords that are easy to type in the demo, and
  approved the two new ones. They were set through the linked CLI, in one statement: both change
  or neither does, and each change had to match exactly one `@example.test` staff account with
  that role (`crypt` with a bcrypt salt, as Supabase stores them). A read-only check confirmed
  both. The new passwords are only in `.staging-accounts.json` (git ignores it), not in any file
  of the repository. They were shown in the chat only because the user asked for them.
- **Two more test students.** The user gave two more school addresses and approved adding them:
  Test Student Two and Test Student Three. They were added through the linked CLI, in one
  transaction like the seed: the account (email confirmed, no password), the student row (grade
  12, section TEST-A, class adviser "Ms. Demo Adviser", as for Test Student One), and the parental
  consent and the assent. The transaction first checked that neither address had an account. The addresses were
  passed only as a variable on the command, never written to a file.
- **Checked (read only):** both accounts have one sign-in identity, no password, a confirmed email,
  and both consents granted. Staging now has 19 accounts: 17 students (3 test students, 14
  fictional) and 2 staff.
- **`docs/deploy/demo-accounts.md`** now lists Test Students One, Two and Three in one row, still
  without their addresses: the repository is public. Nothing else changed: no deletion, no
  migration, no dependency, no app code.
- **Why students have no password:** students sign in only with an emailed 6-digit code (Phase
  12), and the journal asks for a code of its own. This is the design, not a gap in the demo data.

## Mobile pass (13 December): the iPhone landing-page bug, phone layout fixes, first-paint shell (branch dec2026-manuscript-update, user decision, 2026-12-13)

Source: the user's "Mobile pass" brief of 13 December (a student saw the landing page broken on an
iPhone), the step 1 diagnosis reported the same day, the user's approval of step 2 ("OK to start
step 2"), and the user's follow-up of 14 December (finish, then one report; e2e and performance
builds without demo content). Only layout, loading, polish and the test setup changed: no feature,
no dependency, no migration, no RLS change, no build target change; `saw.js` and
`scoring-config.js` are untouched.

- **Cause (step 1).** On iOS Safari 16.4 to 26.x, each "How HingaWeb works" card's picture box
  (aspect ratio 3:2, no width of its own) took its width from the drawing inside it, and the drawing
  took its size from the box. Every layout pass made the card 384 px wider, far off the right edge.
  Reproduced on the WebKit builds of 16.4, 18.2, 18.4, 26.0 and 26.4 (older playwright-core copies
  in a scratch folder, not in the repo). Playwright's own WebKit (27.2) has the fix, so the iPhone
  test projects could not catch it; `playwright.config.js` now says so.
- **Fix.** The card list has one column that cannot grow (`grid-cols-1`, which is
  `minmax(0, 1fr)`), the cards may shrink (`min-w-0`), the box has its own width (`w-full`), and the
  drawing is positioned inside it, so the drawing never sizes the box. Phones cap the box at 200 px
  tall. All three cards checked.
- **The other step 1 failures:**
  - **Check-in bar:** the answered count has its own line (13 px, never wraps), with Back on the
    left and Next or Save on the right below it. Phones get the md button size (44 px; lg from md
    up). The review step fits at 320 px with the whole "Save check-in". The bar is 78 px tall, plus
    the iPhone home bar's safe area.
  - **Student header:** "Menu" never wraps, and its group never shrinks. Below 360 px the logo
    drops its caption.
  - **Answer labels:** below 420 px a five-answer scale takes two rows at 13 px: three answers,
    then two that share the whole row. The landing mood picker does the same below sm (640 px), at
    its original padding. A wider sweep than step 1 (25 widths, 320 to 1280 px, each label also in
    its chosen bold style) found two more cases, now fixed: "Overwhelmed" too wide for its button
    at 640 px, and "Very much" wrapping at 380 to 400 px. Every label now fits whole on one line at
    every width, with no hyphen, on the three engines.
  - **Admin, Reference data:** a placeholder protocol step (one long unbroken token) pushed the
    page sideways at 320 and 360 px. On phones that column may now break anywhere; from md it keeps
    whole words like the other columns.
  - **Guidance, at 320 px:** the iOS 26 pictures showed "Refresh" (queue) and "Change" (a referred
    request's target) broken inside the word. Both buttons now keep their word whole and never
    shrink; the time or the target beside them wraps instead.
  - **Guidance, request detail:** the "Ratings and weights" table broke numbers across two lines at
    every phone width ("0.261" over "6", the stored score "3.714" over "7", "Weigh" over "t"),
    found by the word-break scan below. The table now keeps its words and numbers whole
    (`overflow-wrap: normal` on the table) and still scrolls sideways inside its labelled box, as
    designed. This was there before the mobile pass: the page-wide `overflow-wrap: anywhere` let
    the columns shrink below their numbers.
- **iPhone details:**
  - `viewport-fit=cover`, with the page padded away from the notch (`env(safe-area-inset-left/right)`
    on the body);
  - the check-in bar, the plain footer and the toast keep at least the home bar's safe area at the
    bottom;
  - page layouts fill at least `100svh` (`100vh` where svh is missing);
  - while the note has focus, the bar sits on top of the phone keyboard and the note box is scrolled
    between the top of the screen and the bar (new `useKeyboardInset`, using the visual viewport;
    browsers that shrink the page instead need nothing);
  - inputs were already 16 px, and the 6-digit field already had `one-time-code` and `numeric`.
- **Phone styles first.** The changed phone values are base styles; `sm:`, `md:` and `min-[N]:`
  add the larger-screen values. iOS before 16.4 ignores the newer media query syntax, so older
  iPhones still get the phone styles.
- **First-paint shell** (`index.html`): "HingaWeb", "Loading…", and "Need help right now? Where to
  get help" (a plain link to `/help`), with a small inline style. The whole page is 2.4 KB (1.1 KB
  compressed). No hotline numbers, no colour words, no h1 (the speed check waits for the app's h1),
  and no script (the CSP allows none). React replaces it on its first render.
- **Regression test:** `e2e/mobile/landing-cards.spec.js`, with the check in
  `e2e/helpers/landing-cards.js`. After the page settles (fonts loaded, the window widened by 1 px
  and put back twice), each card must be as wide as its list at 320, 390 and 430 px, and the page
  must not scroll sideways. It runs on all five projects. Run by hand on the iOS 26 engine, it
  failed before the fix (cards 3312 px wide at 320 px) and passes after. It also passes after on
  16.4, 18.2, 18.4 and 26.0. Keeping the iOS 26 engine in the test setup needs `playwright-core`
  1.60 as a dependency, so it waits for the user's answer.
- **Builds for the e2e and performance checks never have demo content** (user request, 14
  December). In `playwright.config.js` the web server builds with `VITE_DEMO_CONTENT=false`, and a
  value already in the environment beats `.env.local`. A server already running on port 4173 is
  reused as it is, so `e2e/global-setup.js` stops the run with a message when `dist/` holds the
  demo content (a text that only `src/content/demo-content.js` has). A run against a deployed
  preview (`PERF_BASE_URL` on https) is not checked. Tested both ways: with a demo file in
  `dist/`, the run stopped with the message; with no server running, Playwright built `dist/`
  without demo content while `.env.local` still turned demo mode on, and the tests passed.
- **iOS 15 (engine test only; the build target is unchanged):**
  - **WebKit 15.4** (iOS 15.4 to 15.8; Playwright 1.23's build): at 390 px every screen tried works,
    with the right colours and font and no sideways scroll: landing, help, guides, login, sign-in
    with an emailed code, the check-in steps, resources, trends, journal and crisis. Only the
    breathing animation fails (this Windows build has no WebAssembly; on a real iOS 15, Safari does
    not know the CSP's `wasm-unsafe-eval`, so it may not play there either; it is decorative). At
    1024 px, an iPad shows the phone layout stretched across the screen. Every breakpoint uses the
    newer range syntax, which Safari supports from 16.4.
  - **WebKit 15.0** (iOS 15.0 to 15.3; Playwright 1.15's build): the app runs, and all its text and
    links work, the hotline call links included. But it has no styles at all: the default font, no
    colours or layout, and both menus showing. Every Tailwind style is inside CSS cascade layers
    (`@layer`), which Safari supports from 15.4.
  - **Option a, measured on a scratch build** (the repo's config unchanged): `build.target` and
    `build.cssTarget` set to Safari 15.4, with CSS minified by Lightning CSS. Each core view is the
    same size (289.1, 290.5, 289.1 and 294.7 KB). The CSS is 8.4 KB brotli in both builds; the
    entry JS is 107.6 KB against 107.8 KB. The breakpoints become `min-width` queries, and at
    1024 px the 15.4 engine then shows the desktop layout. iOS 15.0 to 15.3 would still be
    unstyled: that would need a cascade-layers PostCSS plugin, which is a new dependency (not
    tried).
  - **Option b:** keep the CSS, and Table 2 says iOS 16.4 and Chrome 111.
  - **Android 8:** Chrome 138 is the last Chrome for Android 8 and 9; Chrome 139 needs Android 10
    (Chromium's announcement of June 2025). The build needs Chrome 111, so an Android 8 or 9 phone
    with Chrome 111 to 138 is covered under either option.
  - Pictures (git-ignored), in `docs/screenshots/mobile-pass/full/ios15/`: the 15.0 engine at
    390 px with no styles, and the 15.4 engine at 1024 px with the current build (the phone layout
    stretched) and with option a's scratch build (the desktop layout).
- **Scans** (read only, local stack, Chromium, WebKit 27.2 and the iOS 26 engine, at 320, 360,
  390 and 430 px):
  - 21 student screens: every one passes on all three engines (before: the landing page overflowed
    on iOS 26, the review step at 320 px, and the labels spilled);
  - 13 guidance and admin screens, on Chromium and WebKit 27.2: all pass but one. The
    request detail's "Ratings and weights" table scrolls sideways inside its own labelled,
    focusable box (`ComputationTable`, unchanged, as designed). The iOS 26 run took all 26
    screenshots, then hung at the end; it was stopped.
  - The guidance screens are usable at 390 px: queue cards, request detail and timeline, crisis
    channel.
  - **Word-break scan** of every student, guidance and admin screen at 320, 360, 390 and 430 px (the
    final demo build, with the local demo records loaded): it lists every word that a line break
    splits, and where. On Chromium, WebKit 27.2 and the iOS 26.4 engine, no word is split inside:
    the splits are only after a hyphen ("toll-|free", "check-|in", "STEM-|A") and, on purpose,
    inside the placeholder protocol tokens. The request detail had its "Change" button, whole.
- **Speed** (local stack, the method of `e2e/phase-10/performance.spec.js`: brotli, 400 ms round
  trip, 1 Mbps down, median of 5):

  | View              | First paint, before | First paint, after | Usable, before | Usable, after |
  | ----------------- | ------------------- | ------------------ | -------------- | ------------- |
  | Where to get help | 2.87 s              | 1.66 s             | 2.89 s         | 2.86 s        |
  | Check-in          | 3.34 s              | 1.66 s             | 3.36 s         | 3.36 s        |
  | Resources         | 3.27 s              | 1.67 s             | 3.88 s         | 3.88 s        |
  | Guidance queue    | 3.69 s              | 1.68 s             | 4.39 s         | 4.39 s        |

  The shell paints once the page and its stylesheet arrive, before the scripts. "Usable" does not
  change.

- **Size:** each core view grew by 1.2 KB (check-in 289.1 KB, under the 500 KB limit).
- **Screenshots:** the 390 px before and after pairs of the screens that changed, compressed, in
  `docs/screenshots/mobile-pass/` (22 files, 1.9 MB): the landing page (signed out and signed in)
  and the seven check-in steps from the iOS 26 engine; from Chromium (the only engine of the staff
  "before" set), the admin Reference page and the request detail's ratings table, scrolled to its
  Weight column (a full-page picture shows only the start of that scrolling table). The full set (before and after, for three engines, students and staff)
  is in `docs/screenshots/mobile-pass/full/`, which git ignores. Every other student screen's 390 px
  picture is unchanged, byte for byte, except the journal's unlock time. The other staff screens
  differ at 390 px only in their data: times, timeline rows, and the local demo records.
- **Real-phone checklist:** `docs/deploy/real-phone-checklist.md` (11 steps, one iPhone and one
  Android).
- **Checks** (final code):
  - `npm run verify` twice: as is (`.env.local` still turns demo content on, as the staging build
    does) and with `VITE_DEMO_CONTENT=false`. Both: 493 tests in 70 files (9 new, for
    `useKeyboardInset`), lint, check:copy, check:colours, the build, and check:bundle: each core
    view 289.1 to 294.7 KB with demo content, 288.5 to 294.0 KB without, under the 500 KB limit.
  - End-to-end without demo content, each phase on a fresh database, on five projects (desktop,
    mobile, and the three iPhone projects):

    | Phase   | 02  | 03  | 04  | 05  | 06  | 07  | 08  | 09  | suggestions | mobile |
    | ------- | --- | --- | --- | --- | --- | --- | --- | --- | ----------- | ------ |
    | Passed  | 75  | 40  | 5   | 8   | 6   | 4   | 10  | 6   | 5           | 15     |
    | Skipped | 0   | 0   | 20  | 32  | 24  | 16  | 40  | 24  | 20          | 0      |

    In all 174 passed and none failed; the skipped ones add rows and run on desktop only. After the
    ratings-table fix (one class), phases 07 and 08 and the mobile spec ran again on the rebuilt
    app: 4, 10 and 15 passed.

  - A first full run used a demo build by mistake. Everything passed there except one suggestions
    test, which counts the two placeholder hotlines and found the four demo numbers. The final run
    above uses the build without demo content, as the earlier phases did.
  - The word-break scan above, on the final build.
- **Staging, after the redeploy (14 December):** a new preview deployment of a687c35
  (`--environment preview`), with the `hingaweb-staging.vercel.app` alias moved to it.
  - The 12 quick checks of D3 and the 5 checks for the 13 December changes passed, with no CSP
    error in the browser.
  - The served page holds the shell (2.6 KB, 1.2 KB compressed), with no hotline number.
  - The landing-card check (`e2e/helpers/landing-cards.js`, run by hand) passed on the staging
    site at 320, 390 and 430 px on the iOS 26.4, 26.0 and 16.4 engines and on WebKit 27.2: each
    card as wide as its list, no sideways scroll.
  - Where to get help (`e2e/phase-10/performance.spec.js`, throttled, median of 5): first paint
    1.41 s (3.26 s before the shell, target 3 s), usable 3.51 s (3.47 s before, target 5 s). The
    five visits agree within 240 ms.
- **Waiting on the user:** option a or b for iOS 15 (the build target is unchanged until then);
  whether to add `playwright-core` 1.60 for the iOS 26 engine; the real-phone test; the smoke
  script for the signed-in staging numbers.

## Staging sign-in email (14 December)

- **Reported by the user:** the sign-in email on staging was Supabase's default "Your sign-in
  link" (footer "powered by Supabase"), and its link went to `http://localhost:3000`.
- **Cause:** sections 1, 3 and 4 of `docs/deploy/supabase-dashboard-steps.md`, and the code
  length in section 2, were never applied to hingaweb-staging. Read through the Management API
  (read only): Site URL `http://localhost:3000` (Supabase's default), no redirect URLs, an
  8-digit code valid 3600 seconds, Supabase's link emails for "Magic link" and "Confirm signup"
  (`{{ .ConfirmationURL }}`, no `{{ .Token }}`), and no custom SMTP. The auth log shows both
  emails of that night (00:51 and 00:55) sent by Supabase's built-in sender
  (`mail.app.supabase.io`). Both link clicks signed the test student in on Supabase's side; the
  browser was then sent to the Site URL, localhost:3000.
- **Pushed** (the user's approval of 14 December, hingaweb-staging only), through the Management
  API. Not `supabase config push`, which would also send config.toml's local values. Site URL
  `https://hingaweb-staging.vercel.app`; redirect URLs `https://hingaweb-staging.vercel.app/**`
  only; a 6-digit code valid 600 seconds. Read back: these four fields changed and nothing else.
- **Refused: the two code templates.** Supabase answered `entitlement_required`: on the free plan,
  email templates cannot change while the built-in sender is on. The refused request changed
  nothing (read back). The approved template change (subject "Your HingaWeb code", the whole of
  `supabase/templates/login-code.html` and `signup-code.html`) goes in right after custom SMTP
  is saved. The dashboard steps (section 4) and the runbook's go-live list now say to save SMTP
  first.
- **Custom SMTP (Brevo):** the user's step, in the dashboard, with the SMTP key typed there only.
- **So it cannot slip through again:** `npm run check:staging` (`scripts/staging-check.js`,
  runbook section 6; Going live moves to 7 and the end of the pilot to 8).
  - Part 1 reads the auth settings (Management API, read only; the token comes from
    `SUPABASE_ACCESS_TOKEN` or a hidden prompt and is never printed). It fails on a Site URL or
    redirect URL that is local or not the staging address, a code that is not 6 digits valid 600
    seconds, a "Magic link" or "Confirm signup" email without `{{ .Token }}` or with
    `{{ .ConfirmationURL }}`, or custom SMTP off.
  - Part 2 is the 12 quick checks of D3, which ran from a scratch script until now. They now read
    the hotlines from `src/content/demo-content.js` and include the noindex header.
  - 9 unit tests (`scripts/staging-check.test.js`). Staging only: the runbook says to check the
    pilot project's settings by hand.
- **First run (14 December, after the four fields):** auth settings 3 of 6 (both templates and
  custom SMTP fail, as they should until the SMTP step), site 12 of 12. Lint clean, and the whole
  unit suite passed: 502 tests in 71 files (9 new).
- **Also found, not changed (not in the approved list):** sign-ups and sign-ins 30 and token
  verifications 30 per 5 minutes per IP (dashboard steps, section 6: 300 and 300; a class shares
  one school address), and minimum password length 6 (section 2: 12). The check prints them as
  INFO lines.
- **Reading the auth log:** the Management API's `logs.all` endpoint is gone.
  `/v1/projects/{ref}/analytics/endpoints/logs` takes ClickHouse SQL on one `logs` table
  (`WHERE source = 'auth_logs'`), at most 24 hours at a time. Each sent email logs `mail.send`
  with `mail_type` and `mail_from`.
- **Waiting on the user:** the Brevo SMTP step. Then the two templates go in, one code goes to the
  test student, and the auth log shows whether it left through Brevo (`mail_from`).

## Dev shortcuts: staff 2FA codes and a repeatable demo seed (branch dev-staff-2fa, 2026-12-03)

Found uncommitted on `ui-cbf-visible` next to that feature and moved to its own branch. Local
development only; no app behaviour changes outside the dev server.

- **Staff verify screen (dev server only):** `src/features/auth/devTotp.js` holds fixed TOTP secrets
  for `guidance.one` and `admin.one`. On `/staff/verify` the current code shows in a box (press it to
  fill the field) and is logged to the console every 5 s; `123456` is also accepted and swapped for
  the real code before it is sent. Behind `import.meta.env.DEV`: the production build contains
  neither the secrets nor the box (checked by searching `dist/`). The swap only works where the
  factor uses these known secrets, i.e. the seeded local accounts.
- **`scripts/demo-seed.js`:** inserts those two factors directly into `auth.mfa_factors` and writes
  `.dev-totp.json`. A second run now clears the demo records and loads them again (it used to stop).
  Demo students get fixed IDs. New `npm run db:seed`. `docs/demo.md` updated.
- **`scripts/verify-all-accounts.js`:** logs in to every seeded account in a browser and prints a
  table (needs the dev server on port 5173). No npm script.
- Fixed here: the verify box used `amber-*` classes, which `check:colours` forbids (and which the
  theme does not define); it now uses `butter`/`ink`.
- **Open questions for the team:**
  - `scripts/dev-enrol-totp.js` already enrols these factors through the auth API. Keep both, or
    drop one? (After the demo seed, `dev-enrol-totp.js` just reports "already enrolled".)
  - The clear-out runs with `session_replication_role = 'replica'`, which also turns off foreign-key
    cascades, so rows that point at deleted demo users or requests (audit entries, guide views) can
    be left behind.
  - The clear-out also deletes the check-ins and requests of `student.full` and the 7 demo guides by
    title.
  - Once this and `ui-cbf-visible` are both merged, the `already loaded` catch in
    `e2e/suggestions/suggestions.spec.js` can go, since the seed no longer stops on a second run.
- Checks (2026-12-03): lint, check:copy, check:colours, unit tests, build, check:bundle OK. **Not
  run:** the seed, the inserted factors, and `verify-all-accounts.js` (Docker was not running).

## dev-staff-2fa merged into main (user request, 2026-12-15)

The user asked for all work on one branch, main ("move everything to main"). GitHub now keeps main
only. `dev-staff-2fa` (above) was the one branch whose work was not yet in main; merged with these
choices:

- **Kept from the branch:** `src/features/auth/devTotp.js` and the dev-server code box on
  `/staff/verify` (behind `import.meta.env.DEV`), the two staff TOTP factors and `.dev-totp.json`
  in `scripts/demo-seed.js`, `npm run db:seed`, `scripts/verify-all-accounts.js`, and the
  `docs/demo.md` note.
- **`scripts/demo-seed.js`** keeps main's structure (records in `scripts/demo-data.js`) and main's
  "only once per reset" stop. The branch's clear-and-reload list was written for the 3 December
  records and no longer matches them (v1-draft crisis items, contact attempts, Phase 14 data), so
  a second run would delete part of the data and then fail. The "already loaded" catch in
  `e2e/suggestions/suggestions.spec.js` stays. The secrets are read from `devTotp.js` (one place).
- **The two secrets are public** (the repo is public, and the branch was on GitHub on 15 December).
  They work only on the local stack: `demo-seed.js` refuses any non-local `VITE_SUPABASE_URL`.
  Never enrol them on staging or the pilot.
- **`scripts/verify-all-accounts.js` predates Phase 12:** it signs students in with a password,
  but students now sign in with an emailed code, so its student rows will fail until it is updated.
- Checks (2026-12-15): verify passes both with `.env.local` as is and with
  `VITE_DEMO_CONTENT=false` (lint, check:copy, check:colours, 510/510 unit tests, build,
  check:bundle). Neither build contains the secrets, `DEV_STAFF_SECRETS` or the "Local Dev 2FA"
  box (searched all 70 files in `dist/`). The 2FA SQL the seed builds matches the branch's.
  **Not run:** the seed and the inserted factors (they need a local `db reset`), and
  `verify-all-accounts.js`.

## 24 December: My Requests, run sheet, wording, iOS 15.4, playwright-core 1.60, staging limits (main, user decisions, 2026-12-24)

Source: the user's list of 24 December (nine items, one commit each on main, stop points: no
migration, no other dependency, no other app change, no hosted change except item 6).

### 1. "My Requests" in the student menu (built 18 December, committed 24 December)

- `/my-requests` (`src/features/requests/MyRequestsPage.jsx`): the same progress card as on the
  check-in page (Sent, Seen by the guidance office, Closed), with "You haven't sent a request yet."
  when there is none. The student menu has "My Requests" after "Check-in".
- **What it can show:** only what `my_support_requests()` returns: `id`, `created_at`, `stage`
  (`sent`, `seen`, `open_door`, `closed`), `seen_at`, `closed_at`. No priority band or score, no
  office tag, no staff status words, no note (the database function never selects them). The new
  e2e spec checks the response keys on every row and that the page has none of those words.
- **New e2e spec:** `e2e/phase-07/requests-mine.spec.js`, read only, on all five projects (Chromium
  desktop and Pixel 7, WebKit iPhone SE, SE 3rd gen, 14): opens the page from the student menu (the
  Menu sheet on phones), checks the heading, the title, the rows or the empty line, the words, and
  no sideways scroll. It sorts after `request.spec.js`, so in a phase 07 run it sees the requests
  that file sent.
- **Wait fix (race only), `e2e/phase-02/student-auth.spec.js`** › "routes each seed student by
  consent state", iPhone SE: it failed in 3 of 4 full phase 02 runs (and passed every time run on
  its own, with and without the My Requests change). The trace shows the Menu tap about 300 ms after
  the URL became `/check-in`, before the student layout had replaced the sign-in screen (its logo
  and the check-in requests load after the tap), so the old header's menu opened and the new one
  started closed. The test now waits for the check-in heading before the tap, as the new spec does.
  What the test checks is unchanged. A real tap that early would be lost the same way; the screen
  is still the sign-in screen then.
- Checks: unit tests 512 (two files timed out once under load in the full run and passed on their
  own), lint, check:copy, check:colours; e2e on fresh databases: phase 02 75 passed (after the
  wait), phase 06 journal 3 passed, phase 07 9 passed (4 on desktop, the new spec on 5 projects).

### 4. iOS 15: option a, build target Safari 15.4

- `vite.config.js`: `build.target` and `build.cssTarget` are Safari and iOS 15.4, Chrome and Edge
  111, Firefox 114 (Vite's defaults except Safari, which was 16.4). Lightning CSS is already Vite's
  CSS minifier; with this target it writes every breakpoint as a `min-width` query (the built CSS
  has no range-syntax query left) and keeps the cascade layers, which Safari reads from 15.4.
- **Size per core view** (`check:bundle`, build without demo content), before and after:
  check-in 289.0 and 289.0 KB, resources 290.4 and 290.4 KB, help 289.0 and 289.0 KB, guidance
  queue 294.6 and 294.6 KB: no change at 0.1 KB, all under 500 KB.
- **iOS 15.4 engine** (playwright-core 1.23.4 and its WebKit 15.4 build, rev 1668, in a scratch
  folder, not the repo), iPhone at 390 × 664 and iPad at 1024 × 768, local stack, signed in as
  `student.full` by emailed code: landing, help, login, every check-in step up to the review
  (nothing saved), resources, the journal locked and then opened with its own emailed code. Every
  screen has the Inter font, the theme colours and no sideways scroll; at 1024 px the desktop
  layout shows (before, the 15.4 engine showed the phone layout stretched). The only console
  errors are the breathing animation's (this Windows WebKit build has no WebAssembly, as in the
  mobile pass) and a 204 reply the old engine reports as aborted (`journal_request_code`; the code
  email still arrived and the journal opened).
- **Found during this check, not caused by it:** at 1024 to about 1100 px the student menu breaks
  its labels inside words ("Hom|e", "Check-|in", "Resource|s"). Same on Chromium with this build.
  With six items (before "My Requests") the menu fits at 1024 px. Reported to the user; not fixed
  here (an app change outside the list).
- Manuscript: "Manuscript updates needed" item 16 in `docs/CHANGES_DEC2026.md` (Table 2: iOS 15.4
  or later).

### 5. playwright-core 1.60 for the iOS 26 engine (dev dependency, approved 24 December)

- `package.json` devDependencies: `"playwright-core-ios26": "npm:playwright-core@1.60.0"`, pinned
  (an npm alias, so it sits beside the 1.64 copy that `@playwright/test` uses). Lockfile: one
  package, `dev: true`. Its WebKit is 26.4 (revision 2287).
- Used only by `e2e/mobile/landing-cards-ios26.spec.js`: the landing-card check of the mobile pass
  at 320, 390 and 430 px, in a WebKit 26.4 browser the test launches itself (desktop project only,
  so it runs once). The browser is a one-time download:
  `node node_modules/playwright-core-ios26/cli.js install webkit`. Without it the test is skipped
  with that command as the reason.
- Not in the app: the app code never imports it, and no file in `dist/` mentions playwright (all
  files searched after a fresh build). Vercel installs dev dependencies to build, so the install
  there is about 12.5 MB larger; the served files are unchanged.
- Side effect: the `playwright-core` command in `node_modules/.bin` now starts the 1.60 copy (both
  packages name their command `playwright-core`). Nothing in the repo runs that command;
  `playwright test` and `playwright install` are the `playwright` command of 1.64.
- Checks: `e2e/mobile` 18 passed (the 15 before, and the 3 new ones on WebKit 26.4), 12 skipped
  (the new ones on the four other projects). The check failing before the fix was shown in the
  mobile pass (cards 3312 px wide at 320 px on this engine); the pre-fix build kept then is gone,
  so that was not repeated.

### Menu at 1024 px: whole labels, closer items (user decision, 24 December, option 1)

- `NavItems` (desktop row only): a label never wraps (`whitespace-nowrap`, `shrink-0`), and the
  items sit closer below xl: 10 px each side below 1100 px, 12 px to 1280 px, then the old 16 px
  with the 4 px gap. The Menu sheet is unchanged.
- It also fixes the administrator's menu, which broke its labels the same way at 1024 to 1088 px
  before My Requests (five items and the "Admin console" chip).
- **Scan** (scratch script, local stack, signed in where needed): the student, public, guidance and
  administrator headers at 129 widths from 320 to 1920 px (every 8 px to 1200, then every 40), the
  desktop row from 1024 px and the open Menu sheet below it, on Chromium and WebKit 27.2. It looks
  for a label on two lines, a word split by a line break anywhere in the header, an item past the
  screen or over the account button, and sideways scroll. Before: student 9 widths and admin 9
  widths (1024 to 1088 px) failed. After: none on either engine.
- Checks: layout unit tests 7 passed; e2e on fresh databases, five projects: phase 02 74 passed and
  the known /login contrast flake (axe during the 150 ms fade-in; that spec then passed 45 of 45
  in three repeats), phase 03 40, phase 06 journal 3, phase 07 9, phase 09 6, mobile 18.

### Sample physical activity guide in the demo data (user request, 24 December)

- `scripts/demo-data.js`: "Move a little: short activity to ease stress", published and approved by
  `guidance.one` like the other demo guides, linked to the WHO fact sheet on physical activity
  (<https://www.who.int/news-room/fact-sheets/detail/physical-activity>; it covers the lower
  depression and anxiety symptoms and the well-being benefits). Demo data only: not in
  `supabase/seed.sql`, not in the real content, and no caption in `guide-summaries.js` (captions
  are only for YoungMinds pages), so its card shows the title and link only. Resources have no
  "sample" field; like the other demo guides, it is marked as demo data in the code and in
  `docs/demo.md`.
- **Areas:** school work 1, home and family 1, future 1, coping 5. Ranks with the app's
  `rankResources` (unchanged) among the 12 published demo guides, checked on the loaded rows:
  (4,5,2,3) 7th (top 3: Young carers, Family, Managing exam pressure); (2,2,5,3) 3rd (after
  Thinking about life after senior high, Believing in yourself); (2,2,2,5) 1st (then Believing in
  yourself, Social media).
- Unchanged: the ranking code, the Table 8 test (it uses its own resources), the seed and real
  content. Staging was loaded on 13 December and the seed runs only once, so the guide is not on
  hingaweb-staging.
- Checks: check:copy, check:placeholders (27, unchanged), check:colours, lint, unit tests 512, and
  the suggestions e2e on a fresh database (5 passed; it loads the demo data).

## 24 December: the HingaWeb resource library (main, user request, 2026-12-24)

Source: the user's request of 24 December: "build our own draft resource library. Our team writes
it; the guidance office only approves it." 16 to 20 guides, at least 3 per criterion, each with a
title, a 2 to 3 sentence summary in plain English for Philippine senior high students, one link to a
reputable public page (public bodies first), and four tags. No diagnosis, labels or clinical
advice, and nothing that replaces the crisis path. Demo data: published, with one draft. Real
content: drafts only. The ranking code and the Table 8 test do not change.

### What was built

- **18 guides:** 4 school work, 4 home and family, 4 future, 6 coping. The physical activity guide
  (397fee6) is one of them, with the same title, link and tags.
- **`src/content/resource-library.js`:** what students read, which is the key, title, link, source
  name and summary. It has no tags, so no attribute vector reaches the browser (2.1.6.1.5).
- **`scripts/resource-library.js`:** the tags, which guide is the demo draft (`sleep-routine`), the
  625-profile check, and the drafts SQL.
- **`npm run check:library`:** prints (a), (b) and (c) for the full library and for the demo set,
  and fails if (a) or (b) is not empty. `scripts/resource-library.test.js` asserts the same in the
  unit tests, plus the text rules (2 to 3 sentences, check:copy words, https links of at most 500
  characters, unique keys, links and tag sets).
- **Links:** every candidate link was opened in Chromium (status, final address, title, first
  heading, word count), and each chosen page was read to check that its summary matches. These were
  replaced:
  - The ANU routine page loops on redirects.
  - DepEd Lusog-Isip returned 502.
  - PhilJobNet returned 403 ("This web app is stopped").
  - The UP and CHED main sites show a bot check.
  - The NHS Hull grounding leaflet redirects to the trust's home page.
  - Youth Central (Victoria) gave an HTTP/2 error.
  - My Next Move (US) timed out.
  - The Better Health Channel teen sleep page timed out in 2 of 5 loads (7 seconds with curl). The
    NHS sleep-habits page replaced it.
- **Sources:** 2 Philippine (UniFAST, UP Office of Admissions), WHO 2, UNICEF 3, NHS 4, the
  Queensland Government 2, the UK National Careers Service 1, and 4 university student services
  (Carnegie Mellon, North Carolina twice, Northern Illinois).

### Tags

- The tags were checked with the app's own `rankResources` (unchanged) over all 625 profiles (1 to
  5 on each of C1 to C4):
  - **(a)** A guide must reach the top 3 for at least one profile.
  - **(b)** Every top 3 must hold a guide whose main area (its highest tag, as on the card's area
    chip) is one of the profile's highest-rated areas.
- **Ties:** when the guides at places 3 and 4 have the same similarity, the database breaks the tie
  by approval time, which nobody can know in advance. For those profiles only the guides sure to be
  shown count. A second check ran the real ranking under 200 random approval orders.
- **First draft:** (a) and (b) were already empty. But "Deadlines and putting things off" and "Slow
  breathing" reached the top 3 for one profile each, so six guides were moved by one point
  (procrastination, career exploration, uncertainty, breathing, sleep, trusted person). Every main
  area stayed 4 or 5, and the physical activity guide kept 1, 1, 1, 5.
- **Now:** every guide reaches the top 3 for 30 to 304 profiles, and (a) and (b) are empty for the
  full library and for the demo set, under every approval order tried.

### Where it goes

- **Demo data (`scripts/demo-data.js`):**
  - The five `example.org` seed rows keep their ids and take five guides.
  - Seed row 5 stays the draft as "Sleep and routine", so the approval step can still be shown.
  - The other 13 guides are inserted, published by `guidance.one`.
  - On the loaded rows: 17 published and 1 draft, and the rankings match `check:library`.
- **Real content:** `scripts/load-library.js` prints SQL that adds each guide as a draft (no
  verifier), skips a link already stored, and publishes nothing. `--local` applies it to the local
  stack, refusing any other host, like demo-seed. Locally it gave 18 drafts added, 0 published, and
  0 added on a second run. No migration, and `supabase/seed.sql` is unchanged. See the runbook,
  section 7.
- **Cards:**
  - `guide-summaries.js` matches library guides by the whole link, with or without a trailing slash,
    and shows the summary and source.
  - The YoungMinds captions stay for the guides already stored on hingaweb-staging.
  - `ResourceCard` now shows the whole summary instead of two lines. The landing teaser still shows
    two.
- **Crisis path:** "When home feels heavy" tells a student who is being hurt or does not feel safe to
  call a help line right away. No guide covers abuse or self-harm.
- **Unchanged:** `cbf.js`, the Table 8 test, `saw.js`, `scoring-config.js`, and the database.
  hingaweb-staging still holds the 13 December demo guides, because its seed runs only once.

### Checks

- check:copy (it now also scans the library's titles, summaries and sources), check:library, lint,
  and the library unit tests (10).
- verify: unit tests 522 and check:bundle. The summaries ship in the main bundle, so each core view
  is about 3 KB larger: check-in 292.7 KB, resources 294.1, help 292.7, guidance queue 298.3, all
  under 500 KB.
- e2e on fresh databases:
  - suggestions: 5 passed, with the new expected orders. Hannah (5,1,1,1) sees "Deadlines and
    putting things off", "Asking a teacher for help", "Plan your study week". Bea (4,4,3,3) sees
    "Exam stress: staying steady before tests" first, and "When money worries are on your mind"
    under Home and family.
  - phase 06: 6 passed.
  - phase 03: 40 passed.
  - phase 08: 10 passed.
  - mobile: 18 passed.

## 26 December: resource library sources, review sheet, staging (main, user request, 2026-12-26)

Source: the user's request of 26 December: replace links that are specific to another country
(starting with the NHS money page and the UK National Careers Service). Prefer Philippine sources,
then WHO, UNICEF and UNESCO, and keep foreign university or government pages only for general topics
where nothing local fits. Keep the tags unless the content changes, and keep check:library's (a)
and (b) empty.

- **Replaced (6):**

  | Guide                                    | Was                         | Now                                                           |
  | ---------------------------------------- | --------------------------- | ------------------------------------------------------------- |
  | When money worries are on your mind      | NHS (money worries)         | UNICEF Viet Nam, family budgeting in times of money stress    |
  | Exploring careers that fit you           | UK National Careers Service | DOLE Bureau of Local Employment, Careerinfo PH (careers list) |
  | Exam stress: staying steady before tests | Queensland Government       | UNICEF India, tips for students before exams                  |
  | When home feels heavy                    | Queensland Government       | UNICEF India, six tips for teens and their parents            |
  | When the future feels uncertain          | NHS (dealing with change)   | UNICEF Cambodia (Voices of Youth), five tips                  |
  | Sleep and routine                        | NHS (sleep habits)          | UNICEF Europe and Central Asia, teenagers and tiredness       |

- **Not used:** the BSP's financial education videos for learners (about saving, not about money
  worries at home), UNICEF Nepal (written for the September 2025 protests, with Nepal help lines),
  the PIA sleep feature (bot check, 403), and the Trinity University of Asia course guide (timed
  out).
- **Kept from abroad, general topics:** Carnegie Mellon (study planning), North Carolina
  (procrastination, choosing a course), Northern Illinois (asking a teacher), NHS (breathing).
- **Tags:** unchanged. Each guide keeps its topic, so the tags still hold, and check:library is
  unchanged: (a) and (b) empty for the full library and the demo set, and the same (c) lists.
- **Link check, 26 December:** 17 of 18 loaded in Chromium with the expected title. The UNC advising
  page shows a "Checking connection" step to automated browsers and then loads the page (about 15
  seconds in headless Chromium). A person's browser passes it.
- **Test:** the check:copy unit test now scans the same fields as check:copy (title, summary,
  source). Two UNICEF addresses contain "anxiety" and "anxious", but students do not read the
  address as our copy.
- **Landing page (fixed in 95ee33c):** "Short reads" picked its pictures by the last part of the
  link (`exam-stress`, `sleep-problems`). The new exam link ends in `how-deal-anxiety-exams`, so for
  a while the large card did not show the exam animation. Since 95ee33c the library's exam guide is
  known by its title ("Exam stress: staying steady before tests"), so it gets the large card and the
  animation again, wherever it is listed; two unit tests cover it. Staging's YoungMinds guides are
  still matched by their link.
- **Review sheet:** `docs/resource-library-for-guidance-review.md`, generated from the two library
  files: title, summary, source link, the four tags, and Approve / Change / Reject and Notes columns.
- **Manuscript:** item 17 in "Manuscript updates needed" (`docs/CHANGES_DEC2026.md`): the library is
  drafted by the researchers and approved by the guidance office.
- **Staging resources, 26 December (user decision):** one guarded SQL block through the linked CLI,
  on hingaweb-staging only. Before: 12 rows, all YoungMinds, 11 published, 1 draft (the old "Sleep
  and routine"), 1 resource view (on "Young carers"). It deleted the 11 YoungMinds guides with no
  resource view, set "Young carers" to unpublished, and added the 18 library guides (17 published
  by "Guidance Associate (demo)", "Sleep and routine" a draft). After: 19 rows, 17 published (all
  from the library), 2 drafts ("Young carers" and "Sleep and routine"), resource views unchanged
  at 1. Staging was redeployed from 95ee33c and the alias moved; check:staging: site 12 of 12, auth
  3 of 6 (the code email templates and custom SMTP wait on Brevo).
