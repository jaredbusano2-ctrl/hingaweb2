// Phase 13: answers the check-in one screen at a time, as a student does. `answers` gives the tapped
// label for each column; each question screen's radiogroup is labelled by `${column}-legend`, so
// the screen order lives only in the app (checkinSteps). The safety step and the note are passed
// with Next. Stops on the review step, where Save is (Dec 2026 Phase 3). Mood "Good" or "Very good"
// is the short path.

/** A full check-in, as tapped labels by column ("Okay", so the concern questions follow). */
export const OKAY_ANSWERS = Object.freeze({
  mood: 'Okay',
  c1: 'Not at all',
  c2: 'Not at all',
  c3: 'Not at all',
  c4: 'Very much',
  stress: 'A little',
});

export async function answerCheckin(page, answers = OKAY_ANSWERS) {
  const save = page.getByRole('button', { name: 'Save check-in' });
  // The page loads after sign-in: wait for its first screen (a question, or the review and Save if a
  // draft was already on that step) before reading it, or the first question would be skipped.
  await page.getByRole('radiogroup').or(save).first().waitFor();
  for (let screens = 0; screens < 10; screens += 1) {
    if (await save.isVisible()) return;
    const group = page.getByRole('radiogroup');
    if ((await group.count()) > 0) {
      const column = (await group.getAttribute('aria-labelledby')).replace(/-legend$/, '');
      await group.getByRole('radio', { name: answers[column], exact: true }).click();
    }
    await page.getByRole('button', { name: 'Next' }).click();
  }
  throw new Error('answerCheckin: never reached the Save step');
}
