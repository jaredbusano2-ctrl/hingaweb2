import { screen, within } from '@testing-library/react';

/** A full check-in ("Okay", so the concern questions follow), as tapped labels by column. */
export const OKAY_ANSWERS = Object.freeze({
  mood: 'Okay',
  c1: 'Not at all',
  c2: 'Not at all',
  c3: 'Not at all',
  c4: 'Very much',
  stress: 'A little',
});

/**
 * Phase 13: answers the check-in one screen at a time, as a student does. Each question screen gets
 * the label given for its column (its radiogroup is labelled by `${column}-legend`), so the screen
 * order lives only in checkinSteps(). The safety step and the note are passed with Next.
 * Stops on the review step, where Save is (Dec 2026 Phase 3).
 */
export async function answerCheckin(user, answers = OKAY_ANSWERS) {
  for (let screens = 0; screens < 10; screens += 1) {
    if (screen.queryByRole('button', { name: 'Save check-in' })) return;
    const group = screen.queryByRole('radiogroup');
    if (group) {
      const column = group.getAttribute('aria-labelledby').replace(/-legend$/, '');
      await user.click(within(group).getByRole('radio', { name: answers[column] }));
    }
    await user.click(screen.getByRole('button', { name: 'Next' }));
  }
  throw new Error('answerCheckin: never reached the Save step');
}
