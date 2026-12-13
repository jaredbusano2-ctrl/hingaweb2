# Real-phone checklist (mobile pass, December 2026)

Test once on an iPhone (Safari) and once on an Android phone (Chrome), on the staging site
<https://hingaweb-staging.vercel.app>, after the mobile-pass redeploy. Sign in as one of the test
students (`docs/deploy/demo-accounts.md`). It takes about 10 minutes per phone.

Before you start, note the phone's model and versions:

- iPhone: Settings > General > About > iOS Version.
- Android: Settings > About phone > Android version; Chrome: ⋮ > Settings > About Chrome.

If a step fails, take a screenshot and note the step number.

| #   | Open or tap                                                                                                                                   | Pass looks like                                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Open the site, signed out. On a slow connection you may first see "HingaWeb", "Loading…" and a "Where to get help" link for a moment.         | The home page appears. Swiping left or right moves nothing: the page never scrolls sideways.                                                                                                             |
| 2   | Scroll to **How HingaWeb works**.                                                                                                             | All three cards are exactly as wide as the screen's content. Each picture is about 200 px tall at most (less than a third of the screen), and the text under it reads normally. This was the iPhone bug. |
| 3   | Scroll back up to **How's today, honestly?** and tap **Overwhelmed**.                                                                         | Three faces on the first row, two on the second that share the whole row. Every label is whole on one line, with no hyphen (also "Overwhelmed" once chosen). A short reply appears.                      |
| 4   | Turn the phone sideways, then back.                                                                                                           | Nothing sits under the notch or the camera; no sideways scroll; the page comes back as it was.                                                                                                           |
| 5   | Open **Get help** (footer) or `/help`. Tap one hotline's call button, then cancel the call.                                                   | The hotlines show. The phone's own call prompt opens with that number.                                                                                                                                   |
| 6   | **Log in**: type a test student's email, tap **Send me a code**, then tap the 6-digit code field and enter the code.                          | No zoom when a field is tapped; the code field opens the number keypad. After **Log in**, the check-in opens, and the logo, the round help button and **Menu** fit on one row ("Menu" on one line).      |
| 7   | Answer each check-in question with **Next**; choose **Somewhat** once.                                                                        | Three answers on the first row and two below (one row of five on Plus and Pro Max phones). Every answer is whole on one line, with no hyphen, also once chosen (bold).                                   |
| 8   | Scroll a long step and watch the bar at the bottom.                                                                                           | It stays at the bottom: the count ("… of … answered") on one line, **Back** on the left, **Next** on the right. On an iPhone with a home bar, the buttons sit above the home bar line.                   |
| 9   | On the **note** step, tap the note box and type a few words. Then close the keyboard (iPhone: **Done**; Android: the back gesture or button). | While you type, the bar with **Next** sits right on top of the keyboard and the note box stays visible above it. Once the keyboard closes, the bar goes back to the bottom of the screen.                |
| 10  | Go on to the review step. Do not press **Save check-in** unless you want a test check-in on staging.                                          | **Back** and the whole **Save check-in** button fit side by side; nothing is cut off; no sideways scroll.                                                                                                |
| 11  | Open **Menu**, then **My Trends**, **My Journal** and **Resources**.                                                                          | Each page fits the screen; nothing scrolls sideways.                                                                                                                                                     |

## What a fail means

- Steps 1 to 3 fail: the landing-page fix is not working on this phone (send the iOS version).
- Step 6 zooms in: a field's text is under 16 px.
- Step 9 fails (the keyboard covers **Next** or the note box): tell me whether you could still
  type, and whether closing the keyboard brought the bar back.
