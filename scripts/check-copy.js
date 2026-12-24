// 00 Section 10.3. Fails if UI copy contains diagnostic, clinical, or scoring words.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, flatten } from './lib.js';

export const STUDENT_BANNED = [
  /\bdiagnos\w*/i,
  /\bdisorders?\b/i,
  /\bdepress\w*/i,
  /\banxiety\b/i,
  /\banxious\b/i,
  /\bsymptoms?\b/i,
  /\bpatients?\b/i,
  /\bclinical\b/i,
  /\bclinicians?\b/i,
  /\btherapy\b/i,
  /\btreatments?\b/i,
  /\bscreening\b/i,
  /\bassessments?\b/i,
  /\brisks?\b/i,
  /\bseverity\b/i,
  /\bscor(e|es|ed|ing)\b/i,
  /\bpriorit(y|ies)\b/i,
  /\btriage\b/i,
  /\bP[123]\b/,
  /\bFor Review\b/i,
  /\blabels?\b/i,
  /\bflag\w*/i,
];
export const STAFF_BANNED = [
  /\bdiagnos\w*/i,
  /\bdisorders?\b/i,
  /\bdepress\w*/i,
  /\banxiety\b/i,
  /\bsymptoms?\b/i,
  /\bpatients?\b/i,
  /\brisk scores?\b/i,
  /\brisk levels?\b/i,
  /\bat-risk\b/i,
  /\bscreening\b/i,
  /\bseverity\b/i,
];

/** Returns a list of { key, value, pattern } violations. */
export function findViolations(copy, allowlist) {
  const out = [];
  for (const [key, value] of flatten(copy)) {
    if (allowlist.includes(value)) continue;
    // guidance.* (Phase 08) holds the guidance dashboard copy; it is staff-facing (P08-D1).
    const staff = ['staff.', 'admin.', 'guidance.', 'nav.staff.', 'nav.admin.'].some((p) =>
      key.startsWith(p),
    );
    for (const re of staff ? STAFF_BANNED : STUDENT_BANNED) {
      if (re.test(value)) out.push({ key, value, pattern: String(re) });
    }
  }
  return out;
}

/**
 * Demo content (src/content/demo-content.js, VITE_DEMO_CONTENT only) shows on the student help and
 * crisis screens of the staging site, so it follows the student rules (decision of 13 December).
 */
export function demoViolations(site, directory, allowlist = []) {
  return findViolations({ demo: { site, directory } }, allowlist);
}

if (process.argv[1] && process.argv[1].endsWith('check-copy.js')) {
  const enPath = join(ROOT, 'src/copy/en.js');
  const allowPath = join(ROOT, 'src/copy/allowlist.js');
  if (!existsSync(enPath)) {
    console.log('check:copy: src/copy/en.js not created yet (Phase 02) — nothing to check');
  } else {
    const { en } = await import(pathToFileURL(enPath).href);
    const allowlist = existsSync(allowPath)
      ? (await import(pathToFileURL(allowPath).href)).ALLOWLIST
      : [];
    const v = findViolations(en, allowlist).map((x) => ({ ...x, lang: 'en' }));
    // Bisaya and Tagalog (assent and crisis keys) follow the same student rules. The patterns are
    // English words; the translations keep English school words, so they are checked too.
    for (const lang of ['ceb', 'tl']) {
      const path = join(ROOT, `src/copy/${lang}.js`);
      if (!existsSync(path)) continue;
      const dict = (await import(pathToFileURL(path).href))[lang];
      v.push(...findViolations(dict, allowlist).map((x) => ({ ...x, lang })));
    }
    // Guide card captions (src/content/guide-summaries.js) in all three languages.
    const summariesPath = join(ROOT, 'src/content/guide-summaries.js');
    if (existsSync(summariesPath)) {
      const { GUIDE_SUMMARIES } = await import(pathToFileURL(summariesPath).href);
      for (const lang of ['en', 'ceb', 'tl']) {
        const captions = Object.fromEntries(
          Object.entries(GUIDE_SUMMARIES).map(([slug, c]) => [slug, c[lang]]),
        );
        v.push(
          ...findViolations({ guideSummaries: captions }, allowlist).map((x) => ({ ...x, lang })),
        );
      }
    }
    // The resource library (src/content/resource-library.js): every title and summary students read.
    const libraryPath = join(ROOT, 'src/content/resource-library.js');
    if (existsSync(libraryPath)) {
      const { RESOURCE_LIBRARY } = await import(pathToFileURL(libraryPath).href);
      const library = Object.fromEntries(
        RESOURCE_LIBRARY.map((g) => [
          g.key,
          { title: g.title, summary: g.summary, source: g.source },
        ]),
      );
      v.push(
        ...findViolations({ resourceLibrary: library }, allowlist).map((x) => ({
          ...x,
          lang: 'library',
        })),
      );
    }
    const demoPath = join(ROOT, 'src/content/demo-content.js');
    if (existsSync(demoPath)) {
      const { DEMO_SITE, DEMO_DIRECTORY } = await import(pathToFileURL(demoPath).href);
      v.push(
        ...demoViolations(DEMO_SITE, DEMO_DIRECTORY, allowlist).map((x) => ({
          ...x,
          lang: 'demo',
        })),
      );
    }
    if (v.length) {
      for (const x of v)
        console.error(`check:copy: [${x.lang}] ${x.key} matches ${x.pattern}: "${x.value}"`);
      process.exit(1);
    }
    console.log('check:copy: OK (en, ceb, tl, resource library, demo content)');
  }
}
