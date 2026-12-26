# Demo accounts on hingaweb-staging

The staging site, <https://hingaweb-staging.vercel.app>, holds demo data only. It was loaded on
13 December 2026 by `scripts/staging-seed.js` (`docs/demo.md`, section 3): 2 staff accounts, 8
support requests, 2 crisis events (1 still active), and 12 resources. It has 17 students: 3 test
students and 14 fictional ones. Test Students Two and Three were added the same day, set up like
Test Student One.

**Resources since 26 December 2026:** 19 rows. 17 are published, all from the HingaWeb resource
library (`src/content/resource-library.js`), approved by "Guidance Associate (demo)". 2 are drafts
waiting for approval: the library's "Sleep and routine" and the old "Young carers" guide, kept
unpublished because a student view is recorded for it. The other 11 old YoungMinds guides were
deleted (`docs/questions.md`, "26 December").

> **No passwords in this file.** Each staff password is only in `.staging-accounts.json`, on the
> computer that loaded the demo data. Git ignores that file: never commit it, paste it into a chat
> or send it. Never sign in with a real student's account, and never type real student information
> into staging.

## Accounts to test

| Account                                                                                  | Email                                                                                                       | How to sign in                                                                                                                                                                 | Screens to try                                                                                                                                                              |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guidance staff, "Guidance Associate (demo)"                                              | `guidance.one@example.test`                                                                                 | `/staff/login`: the email and its password from `.staging-accounts.json`, then the 6-digit code from the authenticator app. The first time, you add the authenticator (below). | Queue; a request's detail (status, referral, contact attempts, follow-up date, office tag, Timeline); Crisis; Referrals; Resources (approve and publish)                    |
| Administrator, "Administrator (demo)"                                                    | `admin.one@example.test`                                                                                    | The same, with its own password and its own authenticator entry.                                                                                                               | Accounts; Consent; Reference data; Resources (add, edit, take down); Audit                                                                                                  |
| Test Students One, Two and Three (grade 12, section TEST-A, consent and assent recorded) | The team's own school addresses, one per test student. They are not written here: the repository is public. | `/login`: the email, **Send me a code**, then the 6-digit code from that inbox (look in spam too), **Log in**. There is no password.                                           | Check-in (with "My requests to the guidance office"); Resources ("Suggested for you"); My Trends; My Journal (it asks for its own emailed code); Where to get help; Account |

### The other 14 students cannot sign in

They use `@example.test` addresses, for example `student.full@example.test` ("Ana Reyes").
Students have no password and sign in only with an emailed code, and `example.test` addresses
receive no mail, so nobody can sign in as them. They exist only to fill the queue, the crisis
channel and the trends with sample data.

## First sign-in of each staff account: add the authenticator

Do this for both staff accounts as soon as the demo data is loaded: until an account has its
authenticator, whoever knows its password could add theirs.

1. Open <https://hingaweb-staging.vercel.app/staff/login>.
2. Enter the email and its password from `.staging-accounts.json`, then press **Continue**.
3. "Set up your staff account" opens at "Step 2 of 2 · Add your authenticator app". Scan the QR
   code with an authenticator app on your phone, for example Google Authenticator or Microsoft
   Authenticator. If you cannot scan it, press **Show key** and type the key into the app.
4. Type the 6-digit code the app shows and press **Finish setup**. Guidance lands on the queue, the
   administrator on Accounts.
5. From then on, each sign-in asks for the app's current code ("Enter your verification code").

Staff are signed out after 15 minutes without activity.

## Test script for the December 16 demo

About 20 minutes. Use two separate sign-ins: an ordinary browser window for the student and a
private (incognito) window for staff. Two tabs of the same window share one sign-in.

1. **Student signs in.** In the ordinary window, open `/login` and sign in as one of the test
   students with the emailed code. The check-in opens.
2. **Check-in.** How are you feeling? **Low**. "School work and academic pressure has been
   affecting me." **Very much**. The next two questions: **Not at all**. "I have been able to manage
   what I am carrying." **Somewhat**. How stressed have you felt today? **Quite a lot**. On the
   safety screen tick nothing and press **Next**, type a short note, check the review, and press
   **Save check-in**. The app asks "Would you like to send this to the guidance office?"
3. **Support request.** Press **Continue to send a request**, choose what it is about, read what
   will be shared, and send it. "Your request was sent" appears. Back on Check-in, "My requests to
   the guidance office" lists it.
4. **Ranked resources.** Open **Resources**. "Suggested for you" lists the guides in the order that
   fits the check-in just saved. No scores are shown.
5. **Journal unlock.** Open **My Journal**: it is locked and asks for a code of its own. If the
   button counts down, wait (one code a minute). Press **Send me a code**, type the new code from
   the inbox and press **Open my journal**. The note from step 2 shows. The journal stays open for
   10 minutes, in this tab only.
6. **Guidance queue.** In the private window, sign in as `guidance.one@example.test` (password, then
   the authenticator code). "Support requests" lists the new request with its priority band, next
   to the 8 demo requests. The list never shows the student's note.
7. **Request detail and timeline.** Open the new request. "What the student sent" shows the note,
   and opening it is recorded. Set the status to **Reviewed**, press **Record a contact attempt** and
   set a follow-up date. **Timeline**, at the bottom, lists each action with who did it and when,
   never the student's text. Reload the student window: "My requests" shows the request as seen by
   the guidance office.
8. **Crisis item.** Leave the private window on the queue. In the student window, open **Check-in**
   and tick "I am thinking about hurting myself or ending my life." The student sees "Help is
   available right now", the hotlines, and "The guidance office has been told." Within seconds the
   queue shows "A new crisis event was raised." Press **Open crisis channel**, then **Acknowledge**,
   then **Mark resolved**.
9. **Administrator adds a resource.** In the private window, sign out and sign in as
   `admin.one@example.test`. Open **Resources** ("Resource library"), press **Add resource**, fill in
   the form with an https link and save. It is saved as a draft: the administrator cannot publish
   it.
10. **Guidance approves it.** Sign out and sign in as guidance again. Open **Resources** ("Resources
    for students"). "Waiting for approval" lists the new draft and the demo drafts "Sleep and
    routine" and "Young carers". Press **Approve and publish**: the guide appears on the public
    **Guides** page.

Everything done in the script stays on staging, and the demo data cannot be loaded a second time.
So resolve each crisis event you raise, and keep test requests to the test students.
