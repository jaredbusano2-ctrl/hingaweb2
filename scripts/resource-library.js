// The four area tags for each guide in src/content/resource-library.js (user request, 2026-12-24).
// Kept out of src/ so no attribute vector reaches the browser bundle (2.1.6.1.5). Values are 0-5,
// in the order of supabase/functions/_shared/cbf.js ATTRIBUTES: school_work (C1), home_family (C2),
// future (C3), managing (C4). The highest value is the guide's main area.
//
// The tags were adjusted (never the ranking code) until, over all 625 rating profiles (1-5 on each
// of C1..C4), every guide reaches the top 3 for some profile and every top 3 holds a guide whose main
// area is one of the profile's highest-rated areas. `npm run check:library` repeats that check.
import { RESOURCE_LIBRARY } from '../src/content/resource-library.js';
import { ATTRIBUTES, primaryAttribute, rankResources } from '../supabase/functions/_shared/cbf.js';

/** key -> [school_work, home_family, future, managing] */
export const LIBRARY_TAGS = Object.freeze({
  'study-planning': [5, 0, 1, 2],
  'exam-stress': [5, 1, 2, 3],
  procrastination: [5, 1, 0, 1],
  'ask-teacher': [4, 0, 1, 1],
  'family-talk': [0, 5, 0, 2],
  'money-worries': [1, 5, 2, 1],
  'college-aid': [1, 5, 4, 0],
  'home-heavy': [1, 5, 0, 3],
  'choosing-course': [2, 0, 5, 1],
  'college-applications': [2, 1, 5, 0],
  'career-exploration': [0, 0, 5, 2],
  uncertainty: [1, 1, 5, 2],
  breathing: [1, 0, 1, 4],
  grounding: [0, 1, 1, 5],
  'sleep-routine': [3, 0, 0, 5],
  'physical-activity': [1, 1, 1, 5],
  'trusted-person': [0, 3, 0, 5],
  'screen-breaks': [2, 1, 0, 4],
});

/** In the demo data this guide stays a draft, so the approval step can be shown (docs/demo.md). */
export const DEMO_DRAFT_KEY = 'sleep-routine';

const toAttributes = (tags) => Object.fromEntries(ATTRIBUTES.map((k, i) => [k, tags[i]]));

/** The library with its tags: { key, title, url, attributes }. */
export function libraryGuides() {
  return RESOURCE_LIBRARY.map((g) => {
    const tags = LIBRARY_TAGS[g.key];
    if (!tags) throw new Error(`resource-library: no tags for "${g.key}"`);
    return { key: g.key, title: g.title, url: g.url, attributes: toAttributes(tags) };
  });
}

const sqlText = (v) => `'${String(v).replace(/'/g, "''")}'`;

/**
 * SQL that adds every library guide as a DRAFT (no verifier, so tg_resources_verify leaves
 * verified_at empty): nothing is published until the guidance office approves it on its Resources
 * screen. A guide whose link is already stored is skipped, so running it twice adds nothing.
 */
export function libraryDraftSql() {
  const rows = libraryGuides().map(
    (g) =>
      `insert into public.resources (title, url, attributes)\n` +
      `  select ${sqlText(g.title)}, ${sqlText(g.url)}, ${sqlText(JSON.stringify(g.attributes))}::jsonb\n` +
      `  where not exists (select 1 from public.resources where url = ${sqlText(g.url)});`,
  );
  return ['begin;', ...rows, 'commit;'].join('\n') + '\n';
}

/** Every rating profile: c1..c4 each 1-5 (C4 stored reversed: higher = more difficulty coping). */
export function allProfiles() {
  const out = [];
  for (let c1 = 1; c1 <= 5; c1 += 1)
    for (let c2 = 1; c2 <= 5; c2 += 1)
      for (let c3 = 1; c3 <= 5; c3 += 1)
        for (let c4 = 1; c4 <= 5; c4 += 1) out.push({ c1, c2, c3, c4 });
  return out;
}

const SAME = 1e-9;
const cos = (a, b) => {
  let d = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < 4; i += 1) {
    d += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return d / Math.sqrt(na * nb);
};

/**
 * The 625-profile check for a set of guides. A top 3 that depends on a tie (equal similarity at
 * places 3 and 4, broken by approval time) counts only the guides that are in it whatever the
 * approval order, so the result holds for any order the office approves in.
 * Returns { neverTop3: [title], missingArea: [profile], ties: number }.
 */
export function checkLibrary(guides) {
  const reached = new Set();
  const missingArea = [];
  let ties = 0;
  for (const p of allProfiles()) {
    const v = [p.c1, p.c2, p.c3, p.c4];
    const top = Math.max(...v);
    const wanted = new Set(ATTRIBUTES.filter((_, i) => v[i] === top));
    const sims = guides
      .map((g) => ({
        g,
        s: cos(
          v,
          ATTRIBUTES.map((k) => g.attributes[k]),
        ),
      }))
      .sort((x, y) => y.s - x.s);
    const third = sims[2].s;
    const tied = sims.length > 3 && Math.abs(sims[3].s - third) < SAME;
    if (tied) ties += 1;
    // Sure to be shown: strictly above the tie at place 3, or the whole top 3 when there is none.
    const sure = tied ? sims.filter((x) => x.s > third + SAME) : sims.slice(0, 3);
    for (const x of sure) reached.add(x.g.key);
    if (!sure.some((x) => wanted.has(primaryAttribute(x.g.attributes)))) missingArea.push(p);
  }
  return {
    neverTop3: guides.filter((g) => !reached.has(g.key)).map((g) => g.title),
    missingArea,
    ties,
  };
}

/** Top 3 titles for one profile, through the real ranking code (ties: approval time, then title). */
export function top3(checkin, guides) {
  return rankResources(
    checkin,
    guides.map((g) => ({ id: g.key, title: g.title, url: g.url, attributes: g.attributes })),
  )
    .slice(0, 3)
    .map((r) => r.title);
}
