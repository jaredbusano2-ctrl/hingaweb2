// Phase 05 · check-in items (00 Section 6.3; 2.1.5.1.3; Fig 11; D-08, D-09).
// Wording is in src/copy/en/checkin.js. This file says which column each item fills, which
// answer scale it uses, and how the tapped answer becomes the stored value.
import { ANSWER_SCALE, MOOD_SCALE, STRESS_SCALE } from './vocabulary.js';

/**
 * 2.1.5.1.3: the items are co-designed with the validator panel before the form is final.
 * Set to 'final' only after co-design. build:pilot fails until then.
 */
export const CHECKIN_ITEMS_STATUS = 'provisional';

/**
 * Dec 2026 Phase 3 (decision 2): each question has its own review status. The wording stays the
 * draft until the guidance office reviews it (16 December 2026). Set a question to
 * QUESTION_APPROVED only after the office approves its wording. build:pilot refuses any question
 * that is not approved. docs/checkin-questions-for-review.md lists them (node
 * scripts/branching-map.js).
 */
export const QUESTION_PENDING = 'pending_guidance_approval';
export const QUESTION_APPROVED = 'approved';

/**
 * The six check-in questions, in column order (the screens follow checkinSteps(), mood first).
 * - c1..c4 feed Equation 1 and content-based filtering; stored 1-5, higher = more urgent (2.2.2.1).
 * - c4 is worded the opposite way (Fig 11, D-09), so its stored value is 6 minus the tapped answer.
 *   If co-design rewords C4 so that "Very much" means harder, set reverseCoded to false.
 * - mood and stress are for the student's own trends only (D-08). Never scored, never shared.
 */
export const CHECKIN_ITEMS = Object.freeze([
  Object.freeze({
    column: 'c1',
    textKey: 'checkin.items.c1',
    scale: ANSWER_SCALE,
    reverseCoded: false,
    status: QUESTION_PENDING,
  }),
  Object.freeze({
    column: 'c2',
    textKey: 'checkin.items.c2',
    scale: ANSWER_SCALE,
    reverseCoded: false,
    status: QUESTION_PENDING,
  }),
  Object.freeze({
    column: 'c3',
    textKey: 'checkin.items.c3',
    scale: ANSWER_SCALE,
    reverseCoded: false,
    status: QUESTION_PENDING,
  }),
  Object.freeze({
    column: 'c4',
    textKey: 'checkin.items.c4',
    hintKey: 'checkin.items.c4Hint',
    scale: ANSWER_SCALE,
    reverseCoded: true,
    status: QUESTION_PENDING,
  }),
  Object.freeze({
    column: 'mood',
    textKey: 'checkin.items.mood',
    scale: MOOD_SCALE,
    reverseCoded: false,
    status: QUESTION_PENDING,
  }),
  Object.freeze({
    column: 'stress',
    textKey: 'checkin.items.stress',
    scale: STRESS_SCALE,
    reverseCoded: false,
    status: QUESTION_PENDING,
  }),
]);

/**
 * Phase 13 · Rizalian Wellness Check (2.1.3.11, 2.1.3.12; PROVISIONAL until the 2026-12-16 review).
 * The opening question is mood. At or above this stored value ("Good", "Very good") the student is
 * doing well: they get an encouraging message and the note, the row holds mood only, and nothing is
 * scored (Phase 11 decision 1). Below it, the concern questions, coping, stress, and safety follow.
 */
export const DOING_WELL_MIN = 4;

/**
 * The stepper's stages, in order (the panel asked for a labeled stepper). Dec 2026 Phase 3: Review
 * is last on both paths: every answer with an Edit button, and Save.
 */
export const STAGES = Object.freeze(['feeling', 'concerns', 'safety', 'note', 'review']);

const step = (stage, column) => Object.freeze(column ? { stage, column } : { stage });
const FULL_PATH = Object.freeze([
  step('feeling', 'mood'),
  step('concerns', 'c1'),
  step('concerns', 'c2'),
  step('concerns', 'c3'),
  step('concerns', 'c4'),
  step('concerns', 'stress'),
  step('safety'),
  step('note'),
  step('review'),
]);
const DOING_WELL_PATH = Object.freeze([step('feeling', 'mood'), step('note'), step('review')]);

/** True once the opening answer says the student is doing well. */
export function isDoingWell(answers) {
  return answers.mood != null && answers.mood >= DOING_WELL_MIN;
}

/** The screens for the answers so far. Until mood is answered, the full path is shown. */
export function checkinSteps(answers) {
  return isDoingWell(answers) ? DOING_WELL_PATH : FULL_PATH;
}

/** The columns a check-in on this path saves: mood only, or all six. */
export function savedColumns(answers) {
  return checkinSteps(answers)
    .filter((s) => s.column)
    .map((s) => s.column);
}

/** The value written to the database for the answer the student tapped (1-5). */
export function storedValue(item, tapped) {
  return item.reverseCoded ? 6 - tapped : tapped;
}

/** The answer the student tapped, recovered from a stored value. Used by the trends view (D-09). */
export function tappedValue(item, stored) {
  return item.reverseCoded ? 6 - stored : stored;
}

/** The questions build:pilot refuses: any the guidance office has not approved. */
export function unapprovedItems(items = CHECKIN_ITEMS) {
  return items.filter((i) => i.status !== QUESTION_APPROVED);
}

export function itemFor(column) {
  return CHECKIN_ITEMS.find((i) => i.column === column);
}
