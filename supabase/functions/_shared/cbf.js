// Content-based filtering (manuscript 2.2.2.4, Equation 2). Pure JavaScript: runs in Deno and Vitest.
// NEVER imported by src/. The student is compared only to resources, never to other students.
// Similarity numbers never leave the server (00 must-never 4); only the order does.

/** Resource attribute keys in criterion order: c1 -> school_work ... c4 -> managing (00 Section 2.4). */
export const ATTRIBUTES = Object.freeze(['school_work', 'home_family', 'future', 'managing']);

/** Equation 2: cos(theta) = (A.B) / (|A||B|). Returns 0 when either vector is all zeros. */
export function cosine(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/** The student's vector: the stored c1..c4 of the latest check-in (higher = more urgent; C4 already reversed, D-09). */
export function toStudentVector(checkin) {
  return [checkin.c1, checkin.c2, checkin.c3, checkin.c4];
}

/** A resource's vector from its attributes jsonb (Table 18). */
export function toResourceVector(attributes) {
  return ATTRIBUTES.map((k) => Number(attributes?.[k] ?? 0));
}

/** The attribute a resource is mostly about (highest value; ties go to the earlier attribute). */
export function primaryAttribute(attributes) {
  let best = ATTRIBUTES[0];
  for (const k of ATTRIBUTES) if ((attributes?.[k] ?? 0) > (attributes?.[best] ?? 0)) best = k;
  return best;
}

const byTitleThenId = (x, y) =>
  x.title.localeCompare(y.title, 'en') || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

/** When the guidance office approved the guide, in ms; a guide without one sorts last. */
const verifiedMs = (r) => {
  const ms = Date.parse(r.verified_at ?? '');
  return Number.isNaN(ms) ? -Infinity : ms;
};
/** Dec 2026 Phase 4: the newest approval first (verified_at, set when the office publishes). */
const byNewestVerified = (x, y) => {
  const a = verifiedMs(x);
  const b = verifiedMs(y);
  return a === b ? 0 : b > a ? 1 : -1;
};

/**
 * Dec 2026 Phase 4: similarities closer than this are a tie. Equal similarities can come out one
 * unit in the last place apart (about 2e-16; managing 1 and managing 5 against (4,5,2,3), say),
 * while two different similarities on the 1-5 and 0-5 scales are at least 2.5e-6 apart.
 */
const SAME_SIMILARITY = 1e-9;
const byMostSimilar = (x, y) => (Math.abs(y.sim - x.sim) < SAME_SIMILARITY ? 0 : y.sim - x.sim);

/**
 * Phase 13: the general list for a "doing well" check-in (mood only, nothing to match). Every
 * published guide, title A-Z then id, in the same shape as rankResources().
 */
export function generalResources(resources) {
  return [...resources].sort(byTitleThenId).map((r) => ({
    id: r.id,
    title: r.title,
    url: r.url,
    area: primaryAttribute(r.attributes),
  }));
}

/**
 * Ranks resources for one check-in, most similar first. Ties (Dec 2026 Phase 4; similarities
 * within SAME_SIMILARITY): the newest approval first (verified_at), then title A-Z, then id.
 * @param {{c1:number,c2:number,c3:number,c4:number}} checkin
 * @param {{id:string,title:string,url:string,attributes:object,verified_at?:string|null}[]} resources
 * @returns {{id:string,title:string,url:string,area:string}[]}  no similarity, no vectors
 */
export function rankResources(checkin, resources) {
  const student = toStudentVector(checkin);
  return resources
    .map((r) => ({ r, sim: cosine(student, toResourceVector(r.attributes)) }))
    .sort((x, y) => byMostSimilar(x, y) || byNewestVerified(x.r, y.r) || byTitleThenId(x.r, y.r))
    .map(({ r }) => ({
      id: r.id,
      title: r.title,
      url: r.url,
      area: primaryAttribute(r.attributes),
    }));
}
