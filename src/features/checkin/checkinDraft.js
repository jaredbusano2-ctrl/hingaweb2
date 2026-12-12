// The check-in the student is filling in, kept in page memory only (00 must-never 14).
// It survives a trip to the crisis screen and back, and is gone when the tab closes or the page
// reloads. It belongs to one signed-in student: another account never sees it.
// fromReview (Dec 2026 Phase 3): the student chose Edit on the review step and has not gone back.

let saved = null; // { owner, answers, note, ticked, step, fromReview }

export function emptyDraft() {
  return { answers: {}, note: '', ticked: [], step: 0, fromReview: false };
}

/** The draft for this student, or an empty one. */
export function loadDraft(owner) {
  if (!saved || saved.owner !== owner) return emptyDraft();
  return {
    answers: { ...saved.answers },
    note: saved.note,
    ticked: [...saved.ticked],
    step: saved.step ?? 0,
    fromReview: saved.fromReview === true,
  };
}

export function saveDraft(owner, draft) {
  saved = {
    owner,
    answers: { ...draft.answers },
    note: draft.note,
    ticked: [...draft.ticked],
    step: draft.step ?? 0,
    fromReview: draft.fromReview === true,
  };
}

export function clearDraft() {
  saved = null;
}
