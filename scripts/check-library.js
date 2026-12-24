// npm run check:library: the 625-profile check of the resource library's tags (scripts/resource-library.js).
// Fails if a guide never reaches the top 3, or if a top 3 has no guide whose main area is one of the
// profile's highest-rated areas. Checks the full library (as the pilot will have it once the office
// approves every guide) and the demo set (the library without its demo draft).
import {
  DEMO_DRAFT_KEY,
  LIBRARY_TAGS,
  checkLibrary,
  libraryGuides,
  top3,
} from './resource-library.js';

const all = libraryGuides();
const sets = [
  ['full library', all],
  ['demo (published)', all.filter((g) => g.key !== DEMO_DRAFT_KEY)],
];
let failed = false;
for (const [name, guides] of sets) {
  const r = checkLibrary(guides);
  console.log(`\n${name}: ${guides.length} guides, 625 profiles, ${r.ties} with a tie at place 3`);
  console.log(`  (a) never in the top 3: ${r.neverTop3.length ? r.neverTop3.join('; ') : 'none'}`);
  console.log(
    `  (b) top 3 without a guide on the highest area: ${
      r.missingArea.length
        ? r.missingArea.map((p) => `(${p.c1},${p.c2},${p.c3},${p.c4})`).join(' ')
        : 'none'
    }`,
  );
  for (const p of [
    [4, 5, 2, 3],
    [2, 2, 5, 3],
    [2, 2, 2, 5],
  ]) {
    const [c1, c2, c3, c4] = p;
    console.log(`  (c) (${p.join(',')}): ${top3({ c1, c2, c3, c4 }, guides).join(' | ')}`);
  }
  if (r.neverTop3.length || r.missingArea.length) failed = true;
}
if (process.argv.includes('--tags')) {
  console.log('\nkey: C1 school, C2 home, C3 future, C4 coping');
  for (const [k, v] of Object.entries(LIBRARY_TAGS)) console.log(`  ${k}: ${v.join(', ')}`);
}
if (failed) {
  console.error('\ncheck:library: FAILED');
  process.exit(1);
}
console.log('\ncheck:library: OK');
