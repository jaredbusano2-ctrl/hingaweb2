# HingaWeb Implementation Plan — 01 · Repository, Database, and Row-Level Security

> **Changed since this plan (December 2026; details in `docs/questions.md`, from "Phase 11").** Phase 11: `parental_consent_required()` switch. Phase 13: a check-in row holds mood only or all the ratings; crisis items and events need `protocol_ref`. Phase 14: `contact_attempts` and `referred_to` (four fixed targets) on support requests, and the audit action `contact_attempt`. Phase 12: `checkins.note` is read only through `my_journal()`. Phase 15: `publish_resource()` and `unpublish_resource()`, the verifier must be a guidance account, notes at most 1000 characters, table comments renumbered. Dec 2026 Phase 2: the journal asks for its own code (`journal_unlocks` table; `journal_request_code()`, `journal_unlock()`, `my_journal(p_key)`, `journal_lock()`, and `journal_unlock_minutes()`, the one place the window is set), and `staff_access_audit.new_value` (VARCHAR(22), the new state or referral target only).

> Read `00-conventions.md` first. This file follows it in everything.
> Every file in this phase is given **in full**. Create each file with exactly this content. Do not reformat SQL, rename anything, or "improve" it. All SQL here was applied and all 142 database tests passed on 10 October 2026.

---

## 1. Goal

Create the repository and the complete database: all 13 tables (Tables 8–20), every constraint, every row-level security (RLS) policy, the triggers that build the `disclosed` copies and write the audit trail, the views and RPC functions later phases call, a local seed, and pgTAP tests that prove every privacy rule.

After this phase, every privacy rule in the manuscript is enforced by the database itself (2.2.6: "row-level security … is the single enforcement point"). Later phases only build screens on top of it.

### 1.1 Prerequisites

| Needed | Check |
|---|---|
| `00-conventions.md` read in full | — |
| Node 24.21.0 via nvm | `node --version` prints `v24.21.0` |
| Docker Desktop running | `docker info` succeeds |
| Git installed | `git --version` |
| Jared has a Supabase account and a Vercel account | used in Step 10 only |

### 1.2 Not in this phase

No screens, no styling, no React components (Phase 02 onward). No Edge Functions (Phases 05–07, 09). No crisis notification webhook (Phase 05). No keep-alive or backups (Phase 10). Do not create any of these early.

### 1.3 Requirements this phase enforces

| Requirement | Enforced by | Proven by test file |
|---|---|---|
| 2.1.3.5, 2.1.5.2.6 Staff have no access to private check-ins | RLS on `checkins`, `prompt_events`, `resource_views` | `01`, `02` |
| 2.1.6.2.1 rule 1 Check-ins owner-only | `checkins_select_own`, `checkins_insert_own` | `02` |
| 2.1.6.2.1 rule 2 Requests readable only by guidance | `support_requests_select_guidance` | `04` |
| 2.1.6.2.1 rule 3 No derived-score column on free text | `checkins` has exactly the Table 8 columns | `02` (`columns_are`) |
| 2.1.6.2.3 Tier 2 only against recorded consent (D-27) | `current_student_has_tier2()` in `checkins_insert_own`, `resource_views_insert_own`, `create_support_request()` | `02`, `04` |
| 2.1.6.2.6 No colour tokens in system output; crisis not a band | CHECK on `triage_decisions.band`; colour words only in the `office_tags` migration | `04`, `npm run check:colours` |
| 2.1.6.2.7 Free text stored, never analysed | No function reads `note`; `note` not selectable directly | `04` |
| 2.1.6.2.8 Audit append-only for every role | No UPDATE/DELETE policies + block triggers (also blocks `service_role`) | `05` |
| 2.1.6.2.9 Staff need the second factor | `is_guidance()` / `is_admin()` require `aal2` | `01`, `03` |
| 2.1.3.6 Every staff action on requests and crisis events recorded | DB triggers and RPCs write `staff_access_audit` | `04`, `05`, `07` |
| 2.1.3.7 Note shown only after opening | `note` column not granted; returned only by `open_support_request()` | `04` |
| 2.1.3.4, 2.1.5.2.5 Office tag staff-only, never computed | `office_tags` insert by guidance only; `assigned_by` forced to the signer | `05` |
| Table 9 / Table 11 disclosed copies (N-02) | `create_support_request()` and `tg_crisis_events_fill()` build them in SQL | `03`, `04` |
| Table 11 crisis event needs an explicit item | `trigger_item_id NOT NULL` + active-item check | `03` |
| Table 19 prompt events never surfaced to staff | Owner-only RLS; no view or RPC exposes them | `02` |
| 2.1.5.3.1 Students self-register; staff created by admin only | `on_auth_user_created` trigger; no insert policy on `staff_accounts` | `06` |
| 2.1.5.3.4 No list of students who have not sent a request | Guidance cannot read `students`; no view lists them | `01` |

---

## 2. Folder structure after this phase

```
hingaweb/
├─ .env.example
├─ .gitignore
├─ .nvmrc
├─ .prettierrc.json
├─ eslint.config.js
├─ index.html
├─ package.json
├─ package-lock.json
├─ vite.config.js
├─ docs/
│  ├─ plan/                       # 00-conventions.md … 10-*.md copied here unchanged
│  ├─ placeholders.md             # generated
│  └─ questions.md
├─ public/
│  └─ favicon.svg
├─ scripts/
│  ├─ lib.js
│  ├─ check-placeholders.js
│  ├─ check-copy.js
│  ├─ check-colour-words.js
│  └─ checks.test.js
├─ src/
│  ├─ main.jsx                    # placeholder; Phase 02 replaces it
│  └─ test/
│     └─ setupTests.js
└─ supabase/
   ├─ config.toml                 # generated by supabase init, then edited (Step 5)
   ├─ seed.sql
   ├─ functions/
   │  └─ _shared/
   │     └─ scoring-config.js
   ├─ migrations/
   │  ├─ 20261010000100_tables.sql
   │  ├─ 20261010000200_office_tags.sql
   │  ├─ 20261010000300_access_helpers.sql
   │  ├─ 20261010000400_triggers.sql
   │  ├─ 20261010000500_rls.sql
   │  ├─ 20261010000600_views_rpcs_privileges.sql
   │  ├─ 20261010000700_realtime.sql
   └─ tests/
      ├─ 01_identity_tables.test.sql
      ├─ 02_checkins.test.sql
      ├─ 03_crisis_events.test.sql
      ├─ 04_support_requests.test.sql
      ├─ 05_office_tags_audit.test.sql
      ├─ 06_resources_items_staff.test.sql
      ├─ 07_views_rpcs.test.sql
```

---

## 3. Step 1 — Create the repository

```bash
mkdir hingaweb && cd hingaweb
git init -b main
echo "24.21.0" > .nvmrc
nvm install && nvm use
```

Create `package.json` exactly as below, then run `npm install` once to create `package-lock.json`. Commit both. From then on use `npm ci`.

**`package.json`**

```json
{
  "name": "hingaweb",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=24.15.0 <25"
  },
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "build:pilot": "node scripts/check-placeholders.js --strict && vite build",
    "preview": "vite preview --port 4173",
    "lint": "eslint .",
    "format": "prettier --write .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:db": "supabase test db",
    "test:e2e": "playwright test",
    "check:placeholders": "node scripts/check-placeholders.js",
    "check:copy": "node scripts/check-copy.js",
    "check:colours": "node scripts/check-colour-words.js",
    "verify": "npm run lint && npm run check:copy && npm run check:colours && npm run test && npm run build"
  },
  "dependencies": {
    "@date-fns/tz": "1.5.0",
    "@fontsource-variable/inter": "5.3.0",
    "@supabase/supabase-js": "2.117.3",
    "date-fns": "4.4.0",
    "lucide-react": "1.54.0",
    "react": "19.3.0",
    "react-dom": "19.3.0",
    "react-router": "7.18.4",
    "workbox-window": "7.4.1",
    "zod": "4.6.5"
  },
  "devDependencies": {
    "@axe-core/playwright": "4.13.0",
    "@eslint/js": "10.0.1",
    "@playwright/test": "1.64.0",
    "@tailwindcss/vite": "4.3.3",
    "@testing-library/jest-dom": "7.0.1",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.7",
    "@vitejs/plugin-react": "6.1.2",
    "eslint": "10.12.0",
    "eslint-plugin-react-hooks": "7.1.1",
    "eslint-plugin-react-refresh": "0.5.7",
    "globals": "17.13.0",
    "jsdom": "30.1.2",
    "prettier": "3.9.9",
    "supabase": "2.120.0",
    "tailwindcss": "4.3.3",
    "vite": "8.3.4",
    "vite-plugin-pwa": "2.0.0",
    "vitest": "5.0.3"
  }
}
```

Check: `npm ls --depth=0` lists every package at exactly the version shown, with no `UNMET` or `invalid` lines.

---

## 4. Step 2 — Project config files

**`.gitignore`**

```gitignore
node_modules/
dist/
dev-dist/
.env
.env.local
.env.*.local
supabase/.branches/
supabase/.temp/
playwright-report/
test-results/
.dev-totp.json
*.log
.DS_Store
```

**`.env.example`**

```bash
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

**`.prettierrc.json`**

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100
}
```

**`eslint.config.js`**

```js
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default [
  { ignores: ['dist', 'dev-dist', 'node_modules', 'playwright-report', 'test-results', 'supabase/.temp'] },
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...js.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'no-restricted-imports': ['error', {
        patterns: [{ group: ['**/supabase/functions/**'], message: 'src/ must never import Edge Function code (00 Section 5.3).' }],
      }],
      'no-restricted-globals': ['error',
        { name: 'localStorage', message: 'No student text in browser storage (00 must-never 14). Only src/lib/storage.js may touch it (Phase 02).' },
        { name: 'sessionStorage', message: 'No student text in browser storage (00 must-never 14).' },
        { name: 'indexedDB', message: 'No student text in browser storage (00 must-never 14).' }],
    },
  },
  {
    files: ['scripts/**/*.js', 'supabase/functions/**/*.js', 'e2e/**/*.js', '*.config.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, Deno: 'readonly' },
    },
    rules: { ...js.configs.recommended.rules },
  },
];
```

**`vite.config.js`**

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Phase 03 adds vite-plugin-pwa here. Do not add it earlier.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setupTests.js'],
    include: ['src/**/*.test.{js,jsx}', 'supabase/functions/_shared/**/*.test.js', 'scripts/**/*.test.js'],
  },
});
```

**`index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="referrer" content="no-referrer" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <title>HingaWeb</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

**`public/favicon.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#FDE4EA"/><path d="M6 18c3-4 5-4 8 0s5 4 8 0 4-3 4-3" fill="none" stroke="#1E1E1E" stroke-width="2.5" stroke-linecap="round"/></svg>
```

**`src/main.jsx`**

```jsx
// Phase 01 placeholder entry point. Phase 02 replaces this file completely.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <main>HingaWeb</main>
  </StrictMode>,
);
```

**`src/test/setupTests.js`**

```js
import '@testing-library/jest-dom/vitest';
```

**`docs/questions.md`**

```markdown
# Open questions for the team

Write one question per heading. Include the phase, the file, and what you would need to know.
```

Also copy all eleven plan files (`00-conventions.md` to `10-*.md`) into `docs/plan/` unchanged.

Notes the AI IDE must follow:
- `eslint.config.js` blocks `localStorage`, `sessionStorage`, and `indexedDB` in `src/`, and blocks imports from `supabase/functions/` in `src/`. Never disable these rules with a comment, except in `src/lib/storage.js` (created in Phase 02).
- `vite.config.js` does not include `vite-plugin-pwa` yet. Phase 03 adds it.

---

## 5. Step 3 — The check scripts (00 Sections 10.3, 10.4, 11.3)

These run on every `npm run verify`. They use Node built-ins only.

**`scripts/lib.js`**

```js
// Shared helpers for the check scripts. Node built-ins only.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const ROOT = process.cwd();

/** Recursively list files under dir (relative to ROOT) whose extension is in exts. */
export function walk(dir, exts) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return [];
  const out = [];
  for (const name of readdirSync(abs)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = join(abs, name);
    if (statSync(full).isDirectory()) out.push(...walk(relative(ROOT, full), exts));
    else if (exts.some((e) => name.endsWith(e)))
      out.push(relative(ROOT, full).split(sep).join('/'));
  }
  return out.sort();
}

export function read(rel) {
  return readFileSync(join(ROOT, rel), 'utf8');
}

/** Flatten a nested copy object into [ ['a.b.c', 'value'], ... ]. */
export function flatten(obj, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...flatten(v, key));
    else if (Array.isArray(v)) v.forEach((item, i) => out.push([`${key}.${i}`, String(item)]));
    else out.push([key, String(v)]);
  }
  return out;
}
```

**`scripts/check-placeholders.js`**

```js
// 00 Section 11.3. Lists every [[OWNER:KEY]] placeholder into docs/placeholders.md.
// --strict (used by build:pilot): exit 1 if any placeholder remains in src/, if scoring is
// PROVISIONAL, or if the check-in items are not final.
import { writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, walk, read } from './lib.js';

export const PLACEHOLDER = /\[\[(GUIDANCE|TEAM|SCHOOL):[A-Za-z0-9_.:-]+\]\]/g;

if (process.argv[1] && process.argv[1].endsWith('check-placeholders.js')) {
  const strict = process.argv.includes('--strict');
  const files = [
    ...walk('src', ['.js', '.jsx', '.css', '.html']),
    ...(existsSync(join(ROOT, 'supabase/seed.sql')) ? ['supabase/seed.sql'] : []),
  ];

  const rows = [];
  for (const file of files) {
    read(file)
      .split('\n')
      .forEach((line, i) => {
        for (const m of line.matchAll(PLACEHOLDER))
          rows.push({ file, line: i + 1, owner: m[1], key: m[0] });
      });
  }

  const md = [
    '# Placeholders still to fill',
    '',
    'Generated by `npm run check:placeholders`. Do not edit by hand.',
    '',
    `Total: ${rows.length}`,
    '',
    '| Owner | Placeholder | File | Line |',
    '|---|---|---|---|',
    ...rows.map((r) => `| ${r.owner} | \`${r.key}\` | ${r.file} | ${r.line} |`),
    '',
  ].join('\n');
  writeFileSync(join(ROOT, 'docs/placeholders.md'), md);
  console.log(`check:placeholders: ${rows.length} placeholder(s) listed in docs/placeholders.md`);

  if (strict) {
    const problems = [];
    const inSrc = rows.filter((r) => r.file.startsWith('src/'));
    if (inSrc.length) problems.push(`${inSrc.length} placeholder(s) remain in src/`);
    const scoringPath = join(ROOT, 'supabase/functions/_shared/scoring-config.js');
    if (!existsSync(scoringPath)) problems.push('scoring-config.js is missing');
    else if ((await import(pathToFileURL(scoringPath).href)).PROVISIONAL !== false)
      problems.push('scoring-config.js PROVISIONAL is not false (scoring session not applied)');
    const itemsPath = join(ROOT, 'src/config/checkin-items.js');
    if (!existsSync(itemsPath)) problems.push('src/config/checkin-items.js is missing');
    else if ((await import(pathToFileURL(itemsPath).href)).CHECKIN_ITEMS_STATUS !== 'final')
      problems.push("checkin-items.js CHECKIN_ITEMS_STATUS is not 'final' (co-design not applied)");
    if (problems.length) {
      console.error('build:pilot blocked:\n- ' + problems.join('\n- '));
      process.exit(1);
    }
    console.log('check:placeholders --strict: OK');
  }
}
```

**`scripts/check-copy.js`**

```js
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
    const staff = key.startsWith('staff.') || key.startsWith('admin.');
    for (const re of staff ? STAFF_BANNED : STUDENT_BANNED) {
      if (re.test(value)) out.push({ key, value, pattern: String(re) });
    }
  }
  return out;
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
    const v = findViolations(en, allowlist);
    if (v.length) {
      for (const x of v) console.error(`check:copy: ${x.key} matches ${x.pattern}: "${x.value}"`);
      process.exit(1);
    }
    console.log('check:copy: OK');
  }
}
```

**`scripts/check-colour-words.js`**

```js
// 00 Section 10.4. Fails if a traffic-light colour word appears outside the allowed places.
// Inside src/config/vocabulary.js and src/copy/en.js, colour words are allowed ONLY between the
// marker comments  // office-tags:start  and  // office-tags:end .
import { walk, read } from './lib.js';

export const COLOUR = /\b(green|yellow|red|amber|emerald|lime|crimson|scarlet)\b/i;

const ALLOWED_WHOLE_FILE = [
  /^supabase\/migrations\/[^/]*_office_tags[^/]*\.sql$/,
  /^src\/features\/guidance\/OfficeTag[^/]*\.jsx$/,
  /^src\/features\/guidance\/office-tag\.css$/,
];
const MARKER_FILES = ['src/config/vocabulary.js', 'src/copy/en.js'];

/** Returns violations [{file, line, text}] for one file's contents. */
export function scanFile(file, text) {
  if (ALLOWED_WHOLE_FILE.some((re) => re.test(file))) return [];
  const markers = MARKER_FILES.includes(file);
  let inside = false;
  const out = [];
  text.split('\n').forEach((line, i) => {
    if (markers && line.includes('office-tags:start')) inside = true;
    if (!(markers && inside) && COLOUR.test(line))
      out.push({ file, line: i + 1, text: line.trim() });
    if (markers && line.includes('office-tags:end')) inside = false;
  });
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('check-colour-words.js')) {
  const files = [
    ...walk('src', ['.js', '.jsx', '.css', '.html', '.json']),
    ...walk('supabase/functions', ['.js', '.json', '.ts']),
    ...walk('supabase/migrations', ['.sql']),
  ];
  const v = files.flatMap((f) => scanFile(f, read(f)));
  if (v.length) {
    for (const x of v) console.error(`check:colours: ${x.file}:${x.line}: ${x.text}`);
    process.exit(1);
  }
  console.log(`check:colours: OK (${files.length} files scanned)`);
}
```

**`scripts/checks.test.js`**

```js
import { describe, it, expect } from 'vitest';
import { findViolations } from './check-copy.js';
import { scanFile } from './check-colour-words.js';
import { PLACEHOLDER } from './check-placeholders.js';

describe('check-copy', () => {
  it('flags diagnostic and scoring words in student copy', () => {
    const v = findViolations({ checkin: { a: 'Your score is ready', b: 'Signs of anxiety' } }, []);
    expect(v.map((x) => x.key)).toEqual(['checkin.a', 'checkin.b']);
  });
  it('lets staff copy use priority words', () => {
    expect(findViolations({ staff: { queue: { a: 'P1 requests first' } } }, [])).toEqual([]);
  });
  it('honours the exact-sentence allowlist', () => {
    const s = 'It is not a diagnosis and it is not a replacement for talking to someone.';
    expect(findViolations({ landing: { a: s } }, [s])).toEqual([]);
  });
});

describe('check-colour-words', () => {
  it('flags a colour word in ordinary code', () => {
    expect(scanFile('src/features/x.jsx', "const tone = 'red';")).toHaveLength(1);
  });
  it('ignores words that only contain colour letters', () => {
    expect(scanFile('src/x.js', 'referred required reduce greenery')).toEqual([]);
  });
  it('allows colour words only between office-tag markers', () => {
    const text = "a: 'red'\n// office-tags:start\nb: 'Red'\n// office-tags:end\nc: 'green'";
    expect(scanFile('src/copy/en.js', text).map((x) => x.line)).toEqual([1, 5]);
  });
  it('allows the office_tags migration', () => {
    expect(
      scanFile('supabase/migrations/20261010000200_office_tags.sql', "('green','yellow','red')"),
    ).toEqual([]);
  });
});

describe('check-placeholders', () => {
  it('matches the three owners only', () => {
    const s = '[[GUIDANCE:hotline_1]] [[TEAM:CEB:assent.title]] [[SCHOOL:it]] [[OTHER:x]]';
    expect([...s.matchAll(PLACEHOLDER)].map((m) => m[1])).toEqual(['GUIDANCE', 'TEAM', 'SCHOOL']);
  });
});
```

Behaviour to confirm:
- `npm run check:copy` prints `src/copy/en.js not created yet (Phase 02) — nothing to check` until Phase 02.
- `npm run check:placeholders` writes `docs/placeholders.md` and always exits 0.
- `node scripts/check-placeholders.js --strict` exits 1 today with two reasons (scoring provisional; `checkin-items.js` missing). That is correct. It only passes before the pilot.

---

## 6. Step 4 — The scoring config file (00 Section 6.1)

Create it now so every later phase finds it in place. No other file may hold a weight, threshold, or gray-zone number.

**`supabase/functions/_shared/scoring-config.js`**

```js
// supabase/functions/_shared/scoring-config.js
// THE ONLY FILE THAT HOLDS SCORING NUMBERS (00 Section 6.1).
// PROVISIONAL VALUES — manuscript 2.2.2.2 and 2.2.2.3 worked examples.
// Replace after the scoring session with the two raters. Then set PROVISIONAL = false.
export const PROVISIONAL = true;

export const SCORING_SOURCE =
  'Manuscript 2.2.2.2 illustrative AHP weights and 2.2.2.3 provisional thresholds';

// Criterion weights, order c1..c4. Must sum to 1 (tolerance 0.0005).
export const WEIGHTS = Object.freeze({ c1: 0.2616, c2: 0.4531, c3: 0.1182, c4: 0.1671 });

// Band thresholds on S (2.2.2.3 worked exhibit):
//   S < P2_MIN            -> P3
//   P2_MIN <= S < P1_MIN  -> P2
//   S >= P1_MIN           -> P1
export const THRESHOLDS = Object.freeze({ P2_MIN: 2.25, P1_MIN: 3.5 });

// Half-width of the gray zone around each threshold. The manuscript gives no value
// ("provisional width, pending the 625-profile enumeration"). 0.10 is a proponent placeholder.
// S is in the gray zone when |S - P2_MIN| < GRAY_ZONE_HALF_WIDTH or |S - P1_MIN| < GRAY_ZONE_HALF_WIDTH.
// Set to 0 to disable.
export const GRAY_ZONE_HALF_WIDTH = 0.1;

// Guardrail floors (2.2.2.3). Both floors stop at P2.
export const GUARDRAILS = Object.freeze({
  anySingleAtMax: Object.freeze({ enabled: true, anchor: 5, floor: 'P2' }), // rule (a)
  twoOrMoreHigh: Object.freeze({ enabled: true, minAnchor: 4, minCount: 2, floor: 'P2' }), // rule (b)
  c4MaxFloorP1: Object.freeze({ enabled: false }), // pending rater decision; stays false until decided
});

// Student-mediated prompt (2.1.5.1.7). "Maximum-severity" is not defined numerically in the
// manuscript; placeholder rule: any of c1..c4 equals 5.
export const MAX_SEV_RULE = Object.freeze({ anyCriterionEquals: 5 });
```

---

## 7. Step 5 — Initialise Supabase locally

```bash
npx supabase init
```

When asked about VS Code Deno settings, answer **N**. Then edit `supabase/config.toml`. Change **only** these keys, leave everything else as generated:

| Section | Key | Value |
|---|---|---|
| (top) | `project_id` | `"hingaweb"` |
| `[db]` | `major_version` | `17` (the generated default; do not change it) |
| `[auth]` | `site_url` | `"http://localhost:5173"` |
| `[auth]` | `additional_redirect_urls` | `["http://localhost:5173/**", "http://localhost:4173/**"]` |
| `[auth]` | `jwt_expiry` | `3600` |
| `[auth]` | `enable_signup` | `true` |
| `[auth]` | `minimum_password_length` | `12` (D-22) |
| `[auth.email]` | `enable_signup` | `true` |
| `[auth.email]` | `enable_confirmations` | `true` |
| `[auth.mfa.totp]` | `enroll_enabled` | `true` |
| `[auth.mfa.totp]` | `verify_enabled` | `true` |

Do not add `[functions.*]` sections yet; each Edge Function phase adds its own.

Start the stack:

```bash
npx supabase start
```

Copy the printed **API URL** and **Publishable key** (older CLIs call it "anon key") into a new file `.env.local`:

```bash
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<the publishable key printed by supabase start>
```

`.env.local` is git-ignored. Never commit it.

---

## 8. Step 6 — Migrations

Create these seven files in `supabase/migrations/` with exactly this content. The file names fix the order. Never edit a migration after it is committed; later phases add new migration files.

Rules the migrations implement (read before copying, so you do not "fix" them):
- **Start from zero.** Migration 500 revokes every table privilege from `anon` and `authenticated`, then grants back only what each policy needs, **by column**. A client can never send a column it was not granted (for example `created_at`, `disclosed`, `assigned_by`, `status` on insert).
- **`support_requests.note` is not granted for SELECT.** The only way to read a note is `open_support_request()`, which writes the `view_request` audit row first. In later phases, never write `select('*')` on `support_requests`; it fails with "permission denied".
- **Students cannot insert support requests at all.** Only `create_support_request()` creates them, and only the `service_role` may call it (from the Phase 07 Edge Function).
- **`disclosed` is always built in SQL** from `students` (and the latest `checkins` row for requests). Clients cannot send it.
- **Audit rows are written by the database** (triggers and RPCs), so a screen cannot forget to log. The UI never inserts into `staff_access_audit` directly.
- **Colour words** (`green`, `yellow`, `red`) appear only in the `office_tags` migration (00 Section 10.4).
- **`aal2` is required** for every guidance and administrator permission, through `is_guidance()` and `is_admin()`.

**`supabase/migrations/20261010000100_tables.sql`**

```sql
-- Phase 01 · Tables (manuscript Tables 8-20). No colour words in this file.

-- Validates a resource attribute vector (Table 16, Fig 32): exactly the four area keys,
-- each an integer from 0 to 5, at least one above 0 (a zero vector has no cosine).
create or replace function public.valid_resource_attributes(a jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(a) = 'object'
     and (select array_agg(k order by k) from jsonb_object_keys(a) as k)
         = array['future', 'home_family', 'managing', 'school_work']
     and (select bool_and(jsonb_typeof(v) = 'number'
                          and (v #>> '{}')::numeric = trunc((v #>> '{}')::numeric)
                          and (v #>> '{}')::numeric between 0 and 5)
          from jsonb_each(a) as e(k, v))
     and (select sum((v #>> '{}')::numeric) from jsonb_each(a) as e(k, v)) > 0;
$$;

-- Table 18 · students
create table public.students (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name     text     not null check (char_length(btrim(full_name)) between 2 and 120),
  grade_level   smallint not null check (grade_level in (11, 12)),
  section       text     not null check (char_length(btrim(section)) between 1 and 60),
  class_adviser text     not null check (char_length(btrim(class_adviser)) between 2 and 120)
);
comment on table public.students is
  'Table 18. Identity source is Supabase Auth. RLS: owner and administrator; no guidance role.';

-- Table 15 · staff_accounts
create table public.staff_accounts (
  id           uuid primary key references auth.users (id) on delete restrict,
  role         text    not null check (role in ('guidance', 'administrator')),
  display_name text    not null check (char_length(btrim(display_name)) between 2 and 120),
  is_active    boolean not null default true
);
comment on table public.staff_accounts is
  'Table 15. Authentication strength is configured in Supabase Auth (2.1.6.2.9).';

-- Table 14 · consent_records
create table public.consent_records (
  id                 uuid primary key default gen_random_uuid(),
  student_id         uuid not null references public.students (id) on delete cascade,
  type               text not null check (type in ('parental', 'assent')),
  instrument_version text not null check (char_length(btrim(instrument_version)) between 1 and 40),
  status             text not null check (status in ('granted', 'withdrawn')),
  signed_at          timestamptz not null default now(),
  withdrawn_at       timestamptz,
  constraint consent_withdrawn_matches_status
    check ((status = 'withdrawn') = (withdrawn_at is not null))
);
create index consent_records_student_type_idx on public.consent_records (student_id, type);
comment on table public.consent_records is 'Table 14. Gates Tier 2 access.';

-- Table 8 · checkins
create table public.checkins (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  c1         smallint not null check (c1 between 1 and 5),
  c2         smallint not null check (c2 between 1 and 5),
  c3         smallint not null check (c3 between 1 and 5),
  c4         smallint not null check (c4 between 1 and 5),
  mood       smallint check (mood between 1 and 5),
  stress     smallint check (stress between 1 and 5),
  note       text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now()
);
create index checkins_student_created_idx on public.checkins (student_id, created_at desc);
comment on table public.checkins is 'Table 8. Owner-only RLS. Never readable by staff. No derived-score column (2.1.6.2.1).';
comment on column public.checkins.note is 'Stored, never analyzed (2.1.6.2.7).';

-- Table 19 · prompt_events
create table public.prompt_events (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  checkin_id uuid references public.checkins (id) on delete set null,
  type       text not null check (type in ('max_sev', 'gray_zone')),
  outcome    text not null check (outcome in ('dismissed', 'request_sent')),
  created_at timestamptz not null default now()
);
create index prompt_events_student_idx on public.prompt_events (student_id);
comment on table public.prompt_events is 'Table 19. Owner-only RLS. Never surfaced to staff, in aggregate or anonymized form.';

-- Table 16 · resources
create table public.resources (
  id          uuid primary key default gen_random_uuid(),
  title       text  not null check (char_length(btrim(title)) between 2 and 160),
  url         text  check (url is null or url ~* '^https://'),
  attributes  jsonb not null check (public.valid_resource_attributes(attributes)),
  verified_by uuid  references public.staff_accounts (id) on delete restrict,
  verified_at timestamptz,
  constraint resources_verified_pair check ((verified_by is null) = (verified_at is null)),
  constraint resources_published_needs_url check (verified_at is null or url is not null)
);
comment on table public.resources is
  'Table 16. Published = verified_by and verified_at both set (D-07). Tier 1 public read. Admin write.';

-- Table 20 · resource_views
create table public.resource_views (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  viewed_at   timestamptz not null default now()
);
create index resource_views_student_idx on public.resource_views (student_id);
comment on table public.resource_views is 'Table 20. Owner-only RLS.';

-- Table 12 · crisis_items
create table public.crisis_items (
  id           uuid primary key default gen_random_uuid(),
  label        text    not null check (char_length(btrim(label)) between 2 and 200),
  protocol_ref text,
  set_version  text    not null check (char_length(btrim(set_version)) between 1 and 20),
  is_active    boolean not null default true
);
comment on table public.crisis_items is 'Table 12. Configuration entity, co-designed item set. Holds no student data.';

-- Table 11 · crisis_events
create table public.crisis_events (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid  not null references public.students (id) on delete restrict,
  disclosed       jsonb not null,
  trigger_item_id uuid  not null references public.crisis_items (id) on delete restrict,
  protocol_ref    text,
  created_at      timestamptz not null default now()
);
create index crisis_events_created_idx on public.crisis_events (created_at desc);
comment on table public.crisis_events is
  'Table 11. DUAL POLICY. Student INSERT: self only, explicit item only. Guidance READ: the sole automatic crossing.';

-- Table 9 · support_requests
create table public.support_requests (
  id           uuid  primary key default gen_random_uuid(),
  student_id   uuid  not null references public.students (id) on delete restrict,
  disclosed    jsonb not null,
  note         text  check (note is null or char_length(note) <= 2000),
  status       text  not null default 'pending'
                     check (status in ('pending', 'reviewed', 'referred', 'resolved')),
  concern_type text  not null check (concern_type in ('academic', 'peer', 'family', 'wellness')),
  follow_up_at timestamptz,
  created_at   timestamptz not null default now()
);
create index support_requests_status_created_idx on public.support_requests (status, created_at);
create index support_requests_student_idx on public.support_requests (student_id);
comment on table public.support_requests is 'Table 9. Voluntary disclosure. Identity reaches staff only on submission.';
comment on column public.support_requests.note is 'Stored, never analyzed (2.1.6.2.7).';

-- Table 10 · triage_decisions
create table public.triage_decisions (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null unique references public.support_requests (id) on delete restrict,
  score       numeric(7, 4),
  band        text not null check (band in ('P1', 'P2', 'P3', 'FR')),
  guardrails  jsonb not null default '{}'::jsonb,
  computed_at timestamptz not null default now(),
  constraint triage_score_needed_unless_fr check (score is not null or band = 'FR')
);
comment on table public.triage_decisions is
  'Table 10. band carries no colour token; crisis is not a band (2.1.6.2.6). guardrails holds fired floors and the rule set used (N-06).';

-- Table 17 · staff_access_audit
create table public.staff_access_audit (
  id              uuid primary key default gen_random_uuid(),
  actor_id        uuid not null references public.staff_accounts (id) on delete restrict,
  request_id      uuid references public.support_requests (id) on delete restrict,
  crisis_event_id uuid references public.crisis_events (id) on delete restrict,
  action          text not null check (action in (
                    'view_request', 'state_change', 'referral', 'tag', 'follow_up',
                    'view_crisis', 'crisis_acknowledged', 'crisis_resolved')),
  created_at      timestamptz not null default now(),
  constraint staff_access_audit_target_required
    check (request_id is not null or crisis_event_id is not null),
  constraint staff_access_audit_target_matches_action check (
    (action in ('view_request', 'state_change', 'referral', 'tag', 'follow_up')
       and request_id is not null and crisis_event_id is null)
    or
    (action in ('view_crisis', 'crisis_acknowledged', 'crisis_resolved')
       and crisis_event_id is not null and request_id is null))
);
create index staff_access_audit_request_idx on public.staff_access_audit (request_id, action, created_at);
create index staff_access_audit_crisis_idx on public.staff_access_audit (crisis_event_id, action, created_at);
create index staff_access_audit_created_idx on public.staff_access_audit (created_at desc);
comment on table public.staff_access_audit is
  'Table 17. Append-only: INSERT and SELECT policies only, no UPDATE or DELETE for any role.';
```

**`supabase/migrations/20261010000200_office_tags.sql`**

```sql
-- Phase 01 · Table 13 · office_tags
-- The ONLY migration allowed to contain the office's colour words (00 Section 10.4).
create table public.office_tags (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references public.support_requests (id) on delete restrict,
  tag         text not null check (tag in ('green', 'yellow', 'red')),
  assigned_by uuid not null references public.staff_accounts (id) on delete restrict,
  assigned_at timestamptz not null default now()
);
create index office_tags_request_idx on public.office_tags (request_id, assigned_at desc);
comment on table public.office_tags is
  'Table 13. The office''s own status tag. Staff-write only, never computed, suggested, or read by any algorithm.';
```

**`supabase/migrations/20261010000300_access_helpers.sql`**

```sql
-- Phase 01 · Access helper functions used by RLS policies.
-- SECURITY DEFINER so they can read staff_accounts / consent_records without recursive RLS.
-- Every function pins search_path = '' and fully qualifies names.

create or replace function public.is_aal2()
returns boolean language sql stable set search_path = ''
as $$ select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2' $$;

create or replace function public.is_active_staff_role(p_role text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.staff_accounts s
    where s.id = (select auth.uid()) and s.role = p_role and s.is_active
  )
$$;

-- Guidance personnel with a verified second factor (2.1.6.2.9).
create or replace function public.is_guidance()
returns boolean language sql stable set search_path = ''
as $$ select public.is_active_staff_role('guidance') and public.is_aal2() $$;

-- Administrator with a verified second factor (2.1.6.2.9).
create or replace function public.is_admin()
returns boolean language sql stable set search_path = ''
as $$ select public.is_active_staff_role('administrator') and public.is_aal2() $$;

-- Any active staff account with a verified second factor.
create or replace function public.is_staff()
returns boolean language sql stable set search_path = ''
as $$ select public.is_guidance() or public.is_admin() $$;

create or replace function public.is_student()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.students s where s.id = (select auth.uid())) $$;

-- Tier 2 = a granted, not-withdrawn parental consent AND a granted, not-withdrawn assent (D-27).
create or replace function public.student_has_tier2(p_student_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.consent_records c
                 where c.student_id = p_student_id and c.type = 'parental' and c.status = 'granted')
     and exists (select 1 from public.consent_records c
                 where c.student_id = p_student_id and c.type = 'assent' and c.status = 'granted')
$$;

create or replace function public.current_student_has_tier2()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_student() and public.student_has_tier2((select auth.uid())) $$;

-- Execute rights for these functions are set in 20261010000600_views_rpcs_privileges.sql.
```

**`supabase/migrations/20261010000400_triggers.sql`**

```sql
-- Phase 01 · Triggers. Server-side stamps, the disclosed copies (N-02), audit writes, and guards.

-- 1. Generic: overwrite a timestamp column with now() on INSERT, so clients cannot back-date rows.
create or replace function public.tg_stamp_now()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new := jsonb_populate_record(new, jsonb_build_object(tg_argv[0], now()));
  return new;
end $$;

create trigger checkins_stamp          before insert on public.checkins
  for each row execute function public.tg_stamp_now('created_at');
create trigger prompt_events_stamp     before insert on public.prompt_events
  for each row execute function public.tg_stamp_now('created_at');
create trigger resource_views_stamp    before insert on public.resource_views
  for each row execute function public.tg_stamp_now('viewed_at');
create trigger crisis_events_stamp     before insert on public.crisis_events
  for each row execute function public.tg_stamp_now('created_at');
create trigger support_requests_stamp  before insert on public.support_requests
  for each row execute function public.tg_stamp_now('created_at');
create trigger triage_decisions_stamp  before insert on public.triage_decisions
  for each row execute function public.tg_stamp_now('computed_at');
create trigger office_tags_stamp       before insert on public.office_tags
  for each row execute function public.tg_stamp_now('assigned_at');
create trigger staff_access_audit_stamp before insert on public.staff_access_audit
  for each row execute function public.tg_stamp_now('created_at');

-- 2. New auth user -> students row (self-registration, 2.1.5.1.1, D-01).
--    Only when the sign-up metadata says account_type = 'student'. Staff rows are created
--    by the admin-accounts Edge Function (Phase 09), never here.
create or replace function public.tg_handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if m ->> 'account_type' = 'student' then
    insert into public.students (id, full_name, grade_level, section, class_adviser)
    values (new.id,
            btrim(m ->> 'full_name'),
            (m ->> 'grade_level')::smallint,
            btrim(m ->> 'section'),
            btrim(m ->> 'class_adviser'));
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.tg_handle_new_user();

-- 3. Consent records: insert always starts as granted; the only allowed update is a withdrawal.
create or replace function public.tg_consent_records_insert()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.status := 'granted';
  new.withdrawn_at := null;
  new.signed_at := now();
  return new;
end $$;
create trigger consent_records_insert before insert on public.consent_records
  for each row execute function public.tg_consent_records_insert();

create or replace function public.tg_consent_records_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if old.status <> 'granted' or new.status <> 'withdrawn'
     or new.id <> old.id or new.student_id <> old.student_id or new.type <> old.type
     or new.instrument_version <> old.instrument_version or new.signed_at <> old.signed_at then
    raise exception 'consent_records: only a withdrawal of a granted record is allowed'
      using errcode = '42501';
  end if;
  new.withdrawn_at := now();
  return new;
end $$;
create trigger consent_records_guard before update on public.consent_records
  for each row execute function public.tg_consent_records_guard();

-- 4. Crisis events: fill the disclosed copy and protocol step from the database (N-02).
--    The browser sends only student_id and trigger_item_id.
create or replace function public.tg_crisis_events_fill()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  s public.students;
  i public.crisis_items;
begin
  if new.trigger_item_id is null then
    raise exception 'crisis_events: an explicit crisis item is required' using errcode = '23502';
  end if;
  select * into s from public.students where id = new.student_id;
  if not found then
    raise exception 'crisis_events: unknown student' using errcode = '23503';
  end if;
  select * into i from public.crisis_items where id = new.trigger_item_id;
  if not found or not i.is_active then
    raise exception 'crisis_events: item is not an active crisis item' using errcode = '23514';
  end if;
  new.disclosed := jsonb_build_object(
    'full_name', s.full_name, 'grade_level', s.grade_level,
    'section', s.section, 'class_adviser', s.class_adviser);
  new.protocol_ref := i.protocol_ref;
  return new;
end $$;
create trigger crisis_events_fill before insert on public.crisis_events
  for each row execute function public.tg_crisis_events_fill();

-- 5. Support requests: after creation only status and follow_up_at may change,
--    and every change is written to the audit trail by the database itself.
create or replace function public.tg_support_requests_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.id <> old.id or new.student_id <> old.student_id or new.disclosed <> old.disclosed
     or new.note is distinct from old.note or new.concern_type <> old.concern_type
     or new.created_at <> old.created_at then
    raise exception 'support_requests: only status and follow_up_at can change' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger support_requests_guard before update on public.support_requests
  for each row execute function public.tg_support_requests_guard();

create or replace function public.tg_support_requests_audit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null then
    raise exception 'support_requests: updates need a signed-in staff member' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    insert into public.staff_access_audit (actor_id, request_id, action)
    values (v_actor, new.id, case when new.status = 'referred' then 'referral' else 'state_change' end);
  end if;
  if new.follow_up_at is distinct from old.follow_up_at then
    insert into public.staff_access_audit (actor_id, request_id, action)
    values (v_actor, new.id, 'follow_up');
  end if;
  return null;
end $$;
create trigger support_requests_audit after update on public.support_requests
  for each row execute function public.tg_support_requests_audit();

-- 6. Office tags: the signed-in staff member is always the assigner; the assignment is audited.
create or replace function public.tg_office_tags_fill()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.assigned_by := (select auth.uid());
  return new;
end $$;
create trigger office_tags_fill before insert on public.office_tags
  for each row execute function public.tg_office_tags_fill();

create or replace function public.tg_office_tags_audit()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.staff_access_audit (actor_id, request_id, action)
  values (new.assigned_by, new.request_id, 'tag');
  return null;
end $$;
create trigger office_tags_audit after insert on public.office_tags
  for each row execute function public.tg_office_tags_audit();

-- 7. Audit trail is append-only for every role, including service_role (2.1.6.2.8).
create or replace function public.tg_block_change()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception '%: rows cannot be changed or deleted', tg_table_name using errcode = '42501';
end $$;
create trigger staff_access_audit_no_update before update or delete on public.staff_access_audit
  for each row execute function public.tg_block_change();
create trigger staff_access_audit_no_truncate before truncate on public.staff_access_audit
  for each statement execute function public.tg_block_change();
create trigger triage_decisions_no_update before update or delete on public.triage_decisions
  for each row execute function public.tg_block_change();
create trigger crisis_events_no_update before update or delete on public.crisis_events
  for each row execute function public.tg_block_change();
create trigger office_tags_no_update before update or delete on public.office_tags
  for each row execute function public.tg_block_change();

-- 8. Crisis items: label, protocol step, and version never change; an item can only be retired.
create or replace function public.tg_crisis_items_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.id <> old.id or new.label <> old.label or new.protocol_ref is distinct from old.protocol_ref
     or new.set_version <> old.set_version or not (old.is_active and not new.is_active) then
    raise exception 'crisis_items: items can only be retired' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger crisis_items_guard before update on public.crisis_items
  for each row execute function public.tg_crisis_items_guard();
create trigger crisis_items_no_delete before delete on public.crisis_items
  for each row execute function public.tg_block_change();

-- 9. Resources: verified_at is set by the server when a verifier is set (publish),
--    and cleared when the verifier is cleared (unpublish).
create or replace function public.tg_resources_verify()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.verified_by is null then
    new.verified_at := null;
  elsif tg_op = 'INSERT' or old.verified_by is distinct from new.verified_by then
    new.verified_at := now();
  else
    new.verified_at := old.verified_at;
  end if;
  return new;
end $$;
create trigger resources_verify before insert or update on public.resources
  for each row execute function public.tg_resources_verify();

-- 10. Staff accounts: an administrator cannot demote or deactivate themselves,
--     and there must always be at least one active administrator.
create or replace function public.tg_staff_accounts_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.id <> old.id then
    raise exception 'staff_accounts: id cannot change' using errcode = '42501';
  end if;
  if old.id = (select auth.uid()) and (new.role <> old.role or new.is_active <> old.is_active) then
    raise exception 'staff_accounts: you cannot change your own role or status' using errcode = '42501';
  end if;
  if old.role = 'administrator' and old.is_active
     and (new.role <> 'administrator' or not new.is_active)
     and (select count(*) from public.staff_accounts
          where role = 'administrator' and is_active and id <> old.id) = 0 then
    raise exception 'staff_accounts: at least one active administrator is required' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger staff_accounts_guard before update on public.staff_accounts
  for each row execute function public.tg_staff_accounts_guard();

-- Execute rights are set in 20261010000600_views_rpcs_privileges.sql.
```

**`supabase/migrations/20261010000500_rls.sql`**

```sql
-- Phase 01 · Row-level security: the single enforcement point for every privacy rule (2.2.6).
-- Start from zero privileges, then grant exactly what each policy class needs.

revoke all on all tables in schema public from anon, authenticated;
-- Edge Functions use service_role; grant it explicitly in case the project does not auto-expose tables.
grant all on all tables in schema public to service_role;

alter table public.students           enable row level security;
alter table public.staff_accounts     enable row level security;
alter table public.consent_records    enable row level security;
alter table public.checkins           enable row level security;
alter table public.prompt_events      enable row level security;
alter table public.resource_views     enable row level security;
alter table public.resources          enable row level security;
alter table public.crisis_items       enable row level security;
alter table public.crisis_events      enable row level security;
alter table public.support_requests   enable row level security;
alter table public.triage_decisions   enable row level security;
alter table public.office_tags        enable row level security;
alter table public.staff_access_audit enable row level security;

-- ===== Table privileges (column lists limit what a client can ever send) =====
grant select on public.students to authenticated;

grant select on public.staff_accounts to authenticated;
grant update (role, is_active, display_name) on public.staff_accounts to authenticated;

grant select on public.consent_records to authenticated;
grant insert (student_id, type, instrument_version) on public.consent_records to authenticated;
grant update (status) on public.consent_records to authenticated;

grant select on public.checkins to authenticated;
grant insert (student_id, c1, c2, c3, c4, mood, stress, note) on public.checkins to authenticated;

grant select on public.prompt_events to authenticated;
grant insert (student_id, checkin_id, type, outcome) on public.prompt_events to authenticated;

grant select on public.resource_views to authenticated;
grant insert (student_id, resource_id) on public.resource_views to authenticated;

grant select on public.resources to anon, authenticated;
grant insert (title, url, attributes, verified_by) on public.resources to authenticated;
grant update (title, url, attributes, verified_by) on public.resources to authenticated;
grant delete on public.resources to authenticated;

grant select on public.crisis_items to authenticated;
grant insert (label, protocol_ref, set_version) on public.crisis_items to authenticated;
grant update (is_active) on public.crisis_items to authenticated;

grant select on public.crisis_events to authenticated;
grant insert (student_id, trigger_item_id) on public.crisis_events to authenticated;

-- The request note is NOT selectable directly; it is returned only by open_support_request(),
-- which writes the audit row first (2.1.3.6, 2.1.3.7).
grant select (id, student_id, disclosed, status, concern_type, follow_up_at, created_at)
  on public.support_requests to authenticated;
grant update (status, follow_up_at) on public.support_requests to authenticated;

grant select on public.triage_decisions to authenticated;

grant select on public.office_tags to authenticated;
grant insert (request_id, tag) on public.office_tags to authenticated;

grant select on public.staff_access_audit to authenticated;
grant insert (actor_id, request_id, crisis_event_id, action) on public.staff_access_audit to authenticated;

-- ===== Policies =====
-- students: owner and administrator; no guidance role (Table 18)
create policy students_select_own on public.students
  for select to authenticated using (id = (select auth.uid()));
create policy students_select_admin on public.students
  for select to authenticated using ((select public.is_admin()));

-- staff_accounts: a staff member always sees their own row (needed before the second factor);
-- active staff at aal2 see all staff names; only an administrator updates.
create policy staff_select_own on public.staff_accounts
  for select to authenticated using (id = (select auth.uid()));
create policy staff_select_staff on public.staff_accounts
  for select to authenticated using ((select public.is_staff()));
create policy staff_update_admin on public.staff_accounts
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- consent_records: owner and administrator; no guidance role (Table 14)
create policy consent_select_own on public.consent_records
  for select to authenticated using (student_id = (select auth.uid()));
create policy consent_select_admin on public.consent_records
  for select to authenticated using ((select public.is_admin()));
create policy consent_insert_own_assent on public.consent_records
  for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.is_student()) and type = 'assent');
create policy consent_insert_admin on public.consent_records
  for insert to authenticated with check ((select public.is_admin()));
create policy consent_update_admin on public.consent_records
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- checkins: owner-only; writing needs Tier 2 (Table 8, 2.1.6.2.1, 2.1.6.2.3)
create policy checkins_select_own on public.checkins
  for select to authenticated using (student_id = (select auth.uid()));
create policy checkins_insert_own on public.checkins
  for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.current_student_has_tier2()));

-- prompt_events: owner-only; never surfaced to staff (Table 19)
create policy prompt_events_select_own on public.prompt_events
  for select to authenticated using (student_id = (select auth.uid()));
create policy prompt_events_insert_own on public.prompt_events
  for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and (checkin_id is null or exists (
      select 1 from public.checkins c where c.id = checkin_id and c.student_id = (select auth.uid()))));

-- resource_views: owner-only (Table 20)
create policy resource_views_select_own on public.resource_views
  for select to authenticated using (student_id = (select auth.uid()));
create policy resource_views_insert_own on public.resource_views
  for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.current_student_has_tier2()));

-- resources: Tier 1 public read of published rows; administrator manages (Table 16)
create policy resources_select_published on public.resources
  for select to anon, authenticated using (verified_at is not null);
create policy resources_select_admin on public.resources
  for select to authenticated using ((select public.is_admin()));
create policy resources_insert_admin on public.resources
  for insert to authenticated with check ((select public.is_admin()));
create policy resources_update_admin on public.resources
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy resources_delete_admin on public.resources
  for delete to authenticated using ((select public.is_admin()));

-- crisis_items: students read active items; staff read all (incl. retired); administrator publishes
create policy crisis_items_select_student on public.crisis_items
  for select to authenticated using (is_active and (select public.is_student()));
create policy crisis_items_select_staff on public.crisis_items
  for select to authenticated using ((select public.is_staff()));
create policy crisis_items_insert_admin on public.crisis_items
  for insert to authenticated with check ((select public.is_admin()));
create policy crisis_items_update_admin on public.crisis_items
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- crisis_events: DUAL POLICY, the sole automatic crossing (Table 11)
create policy crisis_events_insert_own on public.crisis_events
  for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.is_student()));
create policy crisis_events_select_guidance on public.crisis_events
  for select to authenticated using ((select public.is_guidance()));

-- support_requests: guidance only; created only through create_support_request() (Phase 07)
create policy support_requests_select_guidance on public.support_requests
  for select to authenticated using ((select public.is_guidance()));
create policy support_requests_update_guidance on public.support_requests
  for update to authenticated
  using ((select public.is_guidance())) with check ((select public.is_guidance()));

-- triage_decisions: guidance only; written only through create_support_request()
create policy triage_decisions_select_guidance on public.triage_decisions
  for select to authenticated using ((select public.is_guidance()));

-- office_tags: guidance only; staff-write only (Table 13)
create policy office_tags_select_guidance on public.office_tags
  for select to authenticated using ((select public.is_guidance()));
create policy office_tags_insert_guidance on public.office_tags
  for insert to authenticated with check ((select public.is_guidance()));

-- staff_access_audit: INSERT and SELECT only (Table 17)
create policy staff_access_audit_select_staff on public.staff_access_audit
  for select to authenticated using ((select public.is_staff()));
create policy staff_access_audit_insert_guidance on public.staff_access_audit
  for insert to authenticated
  with check (actor_id = (select auth.uid()) and (select public.is_guidance()));
```

**`supabase/migrations/20261010000600_views_rpcs_privileges.sql`**

```sql
-- Phase 01 · Views and RPC functions the UI uses, then the final function privileges.

-- ===== View: the guidance queue (Fig 21, 2.1.3.7, 2.1.5.2.1, 2.1.5.2.2, 2.1.5.2.7) =====
-- security_invoker = true: the caller's RLS applies, so only guidance sees rows.
create view public.support_queue with (security_invoker = true) as
select
  r.id,
  r.created_at,
  r.status,
  r.concern_type,
  r.follow_up_at,
  r.disclosed ->> 'full_name'                  as full_name,
  (r.disclosed ->> 'grade_level')::smallint    as grade_level,
  r.disclosed ->> 'section'                    as section,
  r.disclosed ->> 'class_adviser'              as class_adviser,
  t.band,
  exists (
    select 1 from public.support_requests o
    where o.student_id = r.student_id and o.id <> r.id
      and o.status in ('pending', 'reviewed', 'referred')
  ) as has_other_open_request,
  (select min(a.created_at) from public.staff_access_audit a
    where a.request_id = r.id and a.action in ('state_change', 'referral')) as first_contact_at,
  (
    r.follow_up_at is not null
    and r.follow_up_at < now()
    and not exists (
      select 1 from public.staff_access_audit a
      where a.request_id = r.id
        and a.action in ('state_change', 'referral')
        and a.created_at > coalesce(
          (select max(f.created_at) from public.staff_access_audit f
            where f.request_id = r.id and f.action = 'follow_up'),
          r.created_at)
    )
  ) as is_overdue
from public.support_requests r
left join public.triage_decisions t on t.request_id = r.id;

comment on view public.support_queue is
  'Fig 21 list. No note column: the note is shown only after opening (2.1.3.7).';

-- ===== View: the crisis channel (Fig 24, 2.1.5.2.3; acknowledgement derived from audit, D-05) =====
create view public.crisis_channel with (security_invoker = true) as
select
  e.id,
  e.created_at,
  e.disclosed ->> 'full_name'               as full_name,
  (e.disclosed ->> 'grade_level')::smallint as grade_level,
  e.disclosed ->> 'section'                 as section,
  e.disclosed ->> 'class_adviser'           as class_adviser,
  e.protocol_ref,
  i.label       as item_label,
  i.set_version as item_set_version,
  ack.created_at    as acknowledged_at,
  ack_by.display_name as acknowledged_by,
  res.created_at    as resolved_at,
  res_by.display_name as resolved_by
from public.crisis_events e
join public.crisis_items i on i.id = e.trigger_item_id
left join lateral (
  select a.created_at, a.actor_id from public.staff_access_audit a
  where a.crisis_event_id = e.id and a.action = 'crisis_acknowledged'
  order by a.created_at limit 1) ack on true
left join public.staff_accounts ack_by on ack_by.id = ack.actor_id
left join lateral (
  select a.created_at, a.actor_id from public.staff_access_audit a
  where a.crisis_event_id = e.id and a.action = 'crisis_resolved'
  order by a.created_at limit 1) res on true
left join public.staff_accounts res_by on res_by.id = res.actor_id;

-- ===== RPC: who am I? (routing after sign-in; Phase 02 and 04) =====
create or replace function public.my_account()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  st public.staff_accounts;
  s  public.students;
  v_assent text;
  v_parental text;
begin
  if v_uid is null then
    return jsonb_build_object('kind', 'anonymous');
  end if;
  select * into st from public.staff_accounts where id = v_uid;
  if found then
    return jsonb_build_object('kind', st.role, 'is_active', st.is_active, 'display_name', st.display_name);
  end if;
  select * into s from public.students where id = v_uid;
  if found then
    select c.status into v_assent from public.consent_records c
      where c.student_id = v_uid and c.type = 'assent' order by c.signed_at desc limit 1;
    select c.status into v_parental from public.consent_records c
      where c.student_id = v_uid and c.type = 'parental' order by c.signed_at desc limit 1;
    return jsonb_build_object(
      'kind', 'student',
      'full_name', s.full_name, 'grade_level', s.grade_level,
      'section', s.section, 'class_adviser', s.class_adviser,
      'assent', coalesce(v_assent, 'none'),
      'parental', coalesce(v_parental, 'none'),
      'tier2', public.student_has_tier2(v_uid),
      'has_checkin', exists (select 1 from public.checkins c where c.student_id = v_uid));
  end if;
  return jsonb_build_object('kind', 'none');
end $$;

-- ===== RPC: create a support request and its triage decision in one transaction (Phase 07) =====
-- Called ONLY by the submit-support-request Edge Function with the service role.
-- The disclosed copy is built here from students + the student's latest check-in (N-02).
create or replace function public.create_support_request(
  p_student_id   uuid,
  p_checkin_id   uuid,
  p_note         text,
  p_concern_type text,
  p_score        numeric,
  p_band         text,
  p_guardrails   jsonb)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  s public.students;
  c public.checkins;
  v_latest uuid;
  v_request_id uuid;
  v_created_at timestamptz;
begin
  select * into s from public.students where id = p_student_id;
  if not found then
    raise exception 'unknown_student' using errcode = 'P0002';
  end if;
  if not public.student_has_tier2(p_student_id) then
    raise exception 'consent_required' using errcode = '42501';
  end if;
  select k.id into v_latest from public.checkins k
    where k.student_id = p_student_id order by k.created_at desc limit 1;
  if v_latest is distinct from p_checkin_id then
    raise exception 'stale_checkin' using errcode = '40001';
  end if;
  if p_checkin_id is not null then
    select * into c from public.checkins where id = p_checkin_id;
  elsif p_band <> 'FR' or p_score is not null then
    raise exception 'no_checkin_requires_fr' using errcode = '23514';
  end if;

  insert into public.support_requests (student_id, disclosed, note, concern_type)
  values (
    p_student_id,
    jsonb_build_object(
      'full_name', s.full_name, 'grade_level', s.grade_level,
      'section', s.section, 'class_adviser', s.class_adviser,
      'c1', c.c1, 'c2', c.c2, 'c3', c.c3, 'c4', c.c4),
    nullif(p_note, ''),
    p_concern_type)
  returning id, created_at into v_request_id, v_created_at;

  insert into public.triage_decisions (request_id, score, band, guardrails)
  values (v_request_id, p_score, p_band, coalesce(p_guardrails, '{}'::jsonb));

  return jsonb_build_object('request_id', v_request_id, 'created_at', v_created_at);
end $$;

-- ===== RPC: open one support request (Fig 23). Writes the audit row, then returns the note. =====
create or replace function public.open_support_request(p_request_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  r public.support_requests;
  t public.triage_decisions;
  v_viewed_at timestamptz;
  v_tag jsonb;
begin
  if not public.is_guidance() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into r from public.support_requests where id = p_request_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.staff_access_audit (actor_id, request_id, action)
  values ((select auth.uid()), r.id, 'view_request')
  returning created_at into v_viewed_at;

  select * into t from public.triage_decisions where request_id = r.id;
  select jsonb_build_object('tag', o.tag, 'assigned_at', o.assigned_at, 'assigned_by', sa.display_name)
    into v_tag
    from public.office_tags o join public.staff_accounts sa on sa.id = o.assigned_by
    where o.request_id = r.id order by o.assigned_at desc limit 1;

  return jsonb_build_object(
    'id', r.id, 'created_at', r.created_at, 'status', r.status,
    'concern_type', r.concern_type, 'follow_up_at', r.follow_up_at,
    'note', r.note, 'disclosed', r.disclosed,
    'triage', case when t.id is null then null else jsonb_build_object(
      'score', t.score, 'band', t.band, 'guardrails', t.guardrails, 'computed_at', t.computed_at) end,
    'office_tag', v_tag,
    'has_other_open_request', exists (
      select 1 from public.support_requests o
      where o.student_id = r.student_id and o.id <> r.id
        and o.status in ('pending', 'reviewed', 'referred')),
    'viewed_at', v_viewed_at);
end $$;

-- ===== RPCs: crisis handling (Fig 24; D-05) =====
create or replace function public.log_crisis_view(p_event_id uuid)
returns timestamptz language plpgsql volatile security definer set search_path = ''
as $$
declare v_at timestamptz;
begin
  if not public.is_guidance() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.crisis_events where id = p_event_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.staff_access_audit (actor_id, crisis_event_id, action)
  values ((select auth.uid()), p_event_id, 'view_crisis') returning created_at into v_at;
  return v_at;
end $$;

create or replace function public.acknowledge_crisis_event(p_event_id uuid)
returns timestamptz language plpgsql volatile security definer set search_path = ''
as $$
declare v_at timestamptz;
begin
  if not public.is_guidance() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.crisis_events where id = p_event_id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select created_at into v_at from public.staff_access_audit
    where crisis_event_id = p_event_id and action = 'crisis_acknowledged'
    order by created_at limit 1;
  if v_at is not null then return v_at; end if;   -- idempotent: first acknowledgement stands
  insert into public.staff_access_audit (actor_id, crisis_event_id, action)
  values ((select auth.uid()), p_event_id, 'crisis_acknowledged') returning created_at into v_at;
  return v_at;
end $$;

create or replace function public.resolve_crisis_event(p_event_id uuid)
returns timestamptz language plpgsql volatile security definer set search_path = ''
as $$
declare v_at timestamptz;
begin
  if not public.is_guidance() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.staff_access_audit
                 where crisis_event_id = p_event_id and action = 'crisis_acknowledged') then
    raise exception 'acknowledge_first' using errcode = '23514';
  end if;
  select created_at into v_at from public.staff_access_audit
    where crisis_event_id = p_event_id and action = 'crisis_resolved'
    order by created_at limit 1;
  if v_at is not null then return v_at; end if;   -- idempotent
  insert into public.staff_access_audit (actor_id, crisis_event_id, action)
  values ((select auth.uid()), p_event_id, 'crisis_resolved') returning created_at into v_at;
  return v_at;
end $$;

-- ===== Final privileges (the one place function rights are set) =====
revoke execute on all functions in schema public from public, anon, authenticated;
revoke all on public.support_queue, public.crisis_channel from anon, authenticated;

grant execute on function
  public.valid_resource_attributes(jsonb),
  public.is_aal2(), public.is_active_staff_role(text),
  public.is_guidance(), public.is_admin(), public.is_staff(),
  public.is_student(), public.current_student_has_tier2(),
  public.my_account(),
  public.open_support_request(uuid),
  public.log_crisis_view(uuid), public.acknowledge_crisis_event(uuid), public.resolve_crisis_event(uuid)
  to authenticated;
grant execute on function public.valid_resource_attributes(jsonb) to anon;
grant execute on all functions in schema public to service_role;
grant select on public.support_queue, public.crisis_channel to authenticated, service_role;
```

**`supabase/migrations/20261010000700_realtime.sql`**

```sql
-- Phase 01 · Realtime: only crisis_events is published, so the crisis channel updates immediately
-- (2.1.3.8). Realtime delivers a row only to subscribers whose RLS allows it (guidance).
-- support_requests is deliberately NOT published (the queue refetches instead; Phase 08).
alter publication supabase_realtime add table public.crisis_events;
```

Apply them:

```bash
npx supabase db reset
```

This drops the local database, applies every migration in order, then runs `supabase/seed.sql` (Step 7). It must finish with no errors.

---

## 9. Step 7 — Local seed (00 Section 13.4)

Fictional people only. This file is for local development and tests. **Never run it against the hosted project.** Crisis items are placeholders (00 Section 11.2). Resource links use the reserved `example.org` domain.

**`supabase/seed.sql`**

```sql
-- supabase/seed.sql — LOCAL DEVELOPMENT ONLY. Fictional people. Never run against a hosted project.
-- Password for every account: LocalOnly-Pass-2026

create or replace function pg_temp.seed_user(p_id uuid, p_email text, p_meta jsonb)
returns void language plpgsql as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token)
  values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('LocalOnly-Pass-2026', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, p_meta, now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), p_id, p_id::text,
          jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
          'email', now(), now(), now());
end $$;

-- Students (the on_auth_user_created trigger creates their students rows from this metadata)
select pg_temp.seed_user('11111111-1111-4111-8111-111111111111', 'student.full@example.test',
  '{"account_type":"student","full_name":"Ana Reyes","grade_level":12,"section":"HUMSS-A","class_adviser":"Mr. Ramon Cruz"}');
select pg_temp.seed_user('22222222-2222-4222-8222-222222222222', 'student.noassent@example.test',
  '{"account_type":"student","full_name":"Miguel Tan","grade_level":11,"section":"ABM-B","class_adviser":"Ms. Liza Uy"}');
select pg_temp.seed_user('33333333-3333-4333-8333-333333333333', 'student.noparent@example.test',
  '{"account_type":"student","full_name":"Paolo Diaz","grade_level":11,"section":"HUMSS-C","class_adviser":"Ms. Joy Santos"}');
select pg_temp.seed_user('44444444-4444-4444-8444-444444444444', 'student.withdrawn@example.test',
  '{"account_type":"student","full_name":"Sam Villanueva","grade_level":12,"section":"TVL-A","class_adviser":"Mr. Ben Lim"}');

-- Staff (no students row: account_type is 'staff')
select pg_temp.seed_user('55555555-5555-4555-8555-555555555555', 'guidance.one@example.test',
  '{"account_type":"staff"}');
select pg_temp.seed_user('66666666-6666-4666-8666-666666666666', 'admin.one@example.test',
  '{"account_type":"staff"}');
insert into public.staff_accounts (id, role, display_name, is_active) values
  ('55555555-5555-4555-8555-555555555555', 'guidance', 'Guidance Associate (dev)', true),
  ('66666666-6666-4666-8666-666666666666', 'administrator', 'Administrator (dev)', true);

-- Consent register (the insert trigger always starts a record as granted)
insert into public.consent_records (student_id, type, instrument_version) values
  ('11111111-1111-4111-8111-111111111111', 'parental', 'parental-v1'),
  ('11111111-1111-4111-8111-111111111111', 'assent',   'assent-en-v1'),
  ('33333333-3333-4333-8333-333333333333', 'assent',   'assent-en-v1'),
  ('44444444-4444-4444-8444-444444444444', 'parental', 'parental-v1'),
  ('44444444-4444-4444-8444-444444444444', 'assent',   'assent-en-v1');
update public.consent_records set status = 'withdrawn'
  where student_id = '44444444-4444-4444-8444-444444444444' and type = 'parental';

-- Crisis item set: placeholders until the guidance office co-designs the items (00 Section 11)
insert into public.crisis_items (id, label, protocol_ref, set_version) values
  ('aaaaaaa1-0000-4000-8000-000000000001', '[[GUIDANCE:crisis_item_1]]', '[[GUIDANCE:crisis_protocol_step_1]]', 'v0-placeholder'),
  ('aaaaaaa1-0000-4000-8000-000000000002', '[[GUIDANCE:crisis_item_2]]', '[[GUIDANCE:crisis_protocol_step_2]]', 'v0-placeholder'),
  ('aaaaaaa1-0000-4000-8000-000000000003', '[[GUIDANCE:crisis_item_3]]', '[[GUIDANCE:crisis_protocol_step_3]]', 'v0-placeholder');

-- Resources (dev only; example.org is a reserved test domain). Last one is unpublished.
insert into public.resources (id, title, url, attributes, verified_by) values
  ('bbbbbbb1-0000-4000-8000-000000000001', 'Managing exam pressure',
   'https://example.org/hingaweb-dev/exam-pressure',
   '{"school_work":5,"home_family":1,"future":1,"managing":2}', '55555555-5555-4555-8555-555555555555'),
  ('bbbbbbb1-0000-4000-8000-000000000002', 'Talking to family about money worries',
   'https://example.org/hingaweb-dev/family-money',
   '{"school_work":0,"home_family":5,"future":1,"managing":1}', '55555555-5555-4555-8555-555555555555'),
  ('bbbbbbb1-0000-4000-8000-000000000003', 'When everything feels like too much',
   'https://example.org/hingaweb-dev/too-much',
   '{"school_work":1,"home_family":1,"future":0,"managing":5}', '55555555-5555-4555-8555-555555555555'),
  ('bbbbbbb1-0000-4000-8000-000000000004', 'Thinking about life after senior high',
   'https://example.org/hingaweb-dev/after-shs',
   '{"school_work":1,"home_family":1,"future":5,"managing":0}', '55555555-5555-4555-8555-555555555555'),
  ('bbbbbbb1-0000-4000-8000-000000000005', 'Sleep and routine',
   'https://example.org/hingaweb-dev/sleep',
   '{"school_work":1,"home_family":0,"future":0,"managing":4}', null);
```

Seed accounts (password `LocalOnly-Pass-2026` for all):

| Email | UUID | Kind | Consent state |
|---|---|---|---|
| student.full@example.test | `11111111-1111-4111-8111-111111111111` | student (Ana Reyes, Grade 12, HUMSS-A) | parental + assent granted → Tier 2 |
| student.noassent@example.test | `22222222-2222-4222-8222-222222222222` | student (Miguel Tan, Grade 11, ABM-B) | nothing |
| student.noparent@example.test | `33333333-3333-4333-8333-333333333333` | student (Paolo Diaz, Grade 11, HUMSS-C) | assent only |
| student.withdrawn@example.test | `44444444-4444-4444-8444-444444444444` | student (Sam Villanueva, Grade 12, TVL-A) | assent granted, parental withdrawn |
| guidance.one@example.test | `55555555-5555-4555-8555-555555555555` | guidance | — (TOTP enrolled in Phase 02) |
| admin.one@example.test | `66666666-6666-4666-8666-666666666666` | administrator | — (TOTP enrolled in Phase 02) |

---

## 10. Step 8 — Row-level security tests (pgTAP)

Create these seven files in `supabase/tests/`. Each runs in its own transaction and rolls back, so tests never change the seed. They impersonate users by setting `role` and `request.jwt.claims`, exactly the way Supabase does for real requests.

**`supabase/tests/01_identity_tables.test.sql`**

```sql
-- Phase 01 · Who can read identity and consent data (Tables 14, 18; 2.1.5.2.6; must-never 1)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Student sees only their own students row
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select results_eq($$ select full_name from public.students $$, $$ values ('Ana Reyes') $$,
  'student reads only their own students row');
select results_eq($$ select count(*)::int from public.consent_records $$, $$ values (2) $$,
  'student reads only their own consent records');
reset role;

-- Guidance (aal2) reads NO student-side table
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select is_empty($$ select 1 from public.students $$,        'guidance cannot read students');
select is_empty($$ select 1 from public.consent_records $$, 'guidance cannot read consent_records');
select is_empty($$ select 1 from public.checkins $$,        'guidance cannot read checkins');
select is_empty($$ select 1 from public.prompt_events $$,   'guidance cannot read prompt_events');
select is_empty($$ select 1 from public.resource_views $$,  'guidance cannot read resource_views');
reset role;

-- Administrator (aal2) reads students and consent, but no check-in side table
set local request.jwt.claims = '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select results_eq($$ select count(*)::int from public.students $$, $$ values (4) $$, 'admin reads all students');
select results_eq($$ select count(*)::int from public.consent_records $$, $$ values (5) $$, 'admin reads the consent register');
select is_empty($$ select 1 from public.checkins $$,       'admin cannot read checkins');
select is_empty($$ select 1 from public.prompt_events $$,  'admin cannot read prompt_events');
select is_empty($$ select 1 from public.resource_views $$, 'admin cannot read resource_views');
select is_empty($$ select 1 from public.support_requests $$, 'admin cannot read support_requests');
select is_empty($$ select 1 from public.crisis_events $$,  'admin cannot read crisis_events');
reset role;

-- Administrator at aal1 (no second factor yet) reads nothing beyond their own staff row
set local request.jwt.claims = '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select is_empty($$ select 1 from public.students $$, 'admin at aal1 cannot read students');
select results_eq($$ select role from public.staff_accounts $$, $$ values ('administrator') $$,
  'staff at aal1 sees only their own staff row');
reset role;

-- Anonymous visitors read no student data
set local role anon;
select throws_ok($$ select 1 from public.students $$, '42501', null, 'anon has no privilege on students');
select throws_ok($$ select 1 from public.checkins $$, '42501', null, 'anon has no privilege on checkins');
reset role;

-- Consent: a student may record only their own assent; only an administrator withdraws
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select lives_ok($$ insert into public.consent_records (student_id, type, instrument_version)
                   values ('22222222-2222-4222-8222-222222222222', 'assent', 'assent-en-v1') $$,
  'student records their own assent');
select throws_ok($$ insert into public.consent_records (student_id, type, instrument_version)
                    values ('22222222-2222-4222-8222-222222222222', 'parental', 'parental-v1') $$,
  '42501', null, 'student cannot record parental consent');
select throws_ok($$ insert into public.consent_records (student_id, type, instrument_version)
                    values ('11111111-1111-4111-8111-111111111111', 'assent', 'assent-en-v1') $$,
  '42501', null, 'student cannot record consent for someone else');
select throws_ok($$ insert into public.consent_records (student_id, type, instrument_version, status)
                    values ('22222222-2222-4222-8222-222222222222', 'assent', 'v', 'withdrawn') $$,
  '42501', null, 'status column cannot be sent on insert');
reset role;

set local request.jwt.claims = '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select lives_ok($$ update public.consent_records set status = 'withdrawn'
                   where student_id = '11111111-1111-4111-8111-111111111111' and type = 'parental' $$,
  'admin records a withdrawal');
select results_eq($$ select withdrawn_at is not null from public.consent_records
                     where student_id = '11111111-1111-4111-8111-111111111111' and type = 'parental' $$,
  $$ values (true) $$, 'withdrawal time is stamped by the server');
select throws_ok($$ update public.consent_records set status = 'granted'
                    where student_id = '11111111-1111-4111-8111-111111111111' and type = 'parental' $$,
  '42501', null, 'a withdrawal cannot be undone by update');
select throws_ok($$ delete from public.consent_records $$, '42501', null, 'consent records cannot be deleted');
reset role;

select * from finish();
rollback;
```

**`supabase/tests/02_checkins.test.sql`**

```sql
-- Phase 01 · Private check-ins (Table 8; 2.1.3.5; 2.1.6.2.1; 2.1.6.2.3)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

select columns_are('public', 'checkins',
  array['id','student_id','c1','c2','c3','c4','mood','stress','note','created_at'],
  'checkins has exactly the Table 8 columns (no derived-score column)');

-- Tier 2 student can save a check-in; created_at is set by the server
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select lives_ok($$ insert into public.checkins (student_id, c1, c2, c3, c4, mood, stress, note)
                   values ('11111111-1111-4111-8111-111111111111', 4, 3, 2, 3, 3, 4, 'a private note') $$,
  'Tier 2 student saves a check-in');
select throws_ok($$ insert into public.checkins (student_id, c1, c2, c3, c4, created_at)
                    values ('11111111-1111-4111-8111-111111111111', 1, 1, 1, 1, '2020-01-01') $$,
  '42501', null, 'client cannot set created_at');
select throws_ok($$ insert into public.checkins (student_id, c1, c2, c3, c4)
                    values ('11111111-1111-4111-8111-111111111111', 6, 1, 1, 1) $$,
  '23514', null, 'ratings outside 1-5 are rejected');
select throws_ok($$ insert into public.checkins (student_id, c1, c2, c3, c4)
                    values ('33333333-3333-4333-8333-333333333333', 1, 1, 1, 1) $$,
  '42501', null, 'student cannot write a check-in for someone else');
select throws_ok($$ update public.checkins set c1 = 1 $$, '42501', null, 'check-ins cannot be edited');
select throws_ok($$ delete from public.checkins $$, '42501', null, 'check-ins cannot be deleted by the student');
reset role;

-- No Tier 2 -> no check-in
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select throws_ok($$ insert into public.checkins (student_id, c1, c2, c3, c4)
                    values ('22222222-2222-4222-8222-222222222222', 1, 1, 1, 1) $$,
  '42501', null, 'student with no consent cannot save a check-in');
reset role;
set local request.jwt.claims = '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select throws_ok($$ insert into public.checkins (student_id, c1, c2, c3, c4)
                    values ('33333333-3333-4333-8333-333333333333', 1, 1, 1, 1) $$,
  '42501', null, 'student with assent but no parental consent cannot save a check-in');
reset role;
set local request.jwt.claims = '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select throws_ok($$ insert into public.checkins (student_id, c1, c2, c3, c4)
                    values ('44444444-4444-4444-8444-444444444444', 1, 1, 1, 1) $$,
  '42501', null, 'student whose parental consent was withdrawn cannot save a check-in');
select is_empty($$ select 1 from public.checkins $$, 'another student cannot read Ana''s check-in');
reset role;

-- Prompt events: owner only, and only against the owner's own check-in
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select lives_ok($$ insert into public.prompt_events (student_id, checkin_id, type, outcome)
                   select '11111111-1111-4111-8111-111111111111', id, 'max_sev', 'dismissed' from public.checkins limit 1 $$,
  'student records their own prompt answer');
reset role;
set local request.jwt.claims = '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select is_empty($$ select 1 from public.prompt_events $$, 'prompt events are invisible to other students');
reset role;
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select is_empty($$ select 1 from public.prompt_events $$, 'prompt events are invisible to guidance');
select is_empty($$ select 1 from public.checkins $$, 'check-ins are invisible to guidance');
reset role;

-- Resource views: owner only; needs Tier 2
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select lives_ok($$ insert into public.resource_views (student_id, resource_id)
                   values ('11111111-1111-4111-8111-111111111111', 'bbbbbbb1-0000-4000-8000-000000000001') $$,
  'Tier 2 student records a resource view');
reset role;

select * from finish();
rollback;
```

**`supabase/tests/03_crisis_events.test.sql`**

```sql
-- Phase 01 · Crisis events: the sole automatic crossing (Table 11; 2.1.6.2.7; N-02)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Student inserts an event with only student_id and trigger_item_id
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select lives_ok($$ insert into public.crisis_events (student_id, trigger_item_id)
                   values ('11111111-1111-4111-8111-111111111111', 'aaaaaaa1-0000-4000-8000-000000000001') $$,
  'student raises a crisis event by selecting an explicit item');
select throws_ok($$ insert into public.crisis_events (student_id, trigger_item_id, disclosed)
                    values ('11111111-1111-4111-8111-111111111111', 'aaaaaaa1-0000-4000-8000-000000000001', '{"full_name":"x"}') $$,
  '42501', null, 'student cannot supply the disclosed copy');
select throws_ok($$ insert into public.crisis_events (student_id, trigger_item_id)
                    values ('22222222-2222-4222-8222-222222222222', 'aaaaaaa1-0000-4000-8000-000000000001') $$,
  '42501', null, 'student cannot raise an event for someone else');
select throws_ok($$ insert into public.crisis_events (student_id) values ('11111111-1111-4111-8111-111111111111') $$,
  '23502', null, 'an event without an explicit item is impossible');
select is_empty($$ select 1 from public.crisis_events $$, 'the student cannot read crisis events back');
reset role;

-- A student with no consent can still raise a crisis event (safety is never gated)
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select lives_ok($$ insert into public.crisis_events (student_id, trigger_item_id)
                   values ('22222222-2222-4222-8222-222222222222', 'aaaaaaa1-0000-4000-8000-000000000002') $$,
  'crisis selection is not gated by consent');
reset role;

-- Retired items cannot be selected
update public.crisis_items set is_active = false where id = 'aaaaaaa1-0000-4000-8000-000000000003';
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select throws_ok($$ insert into public.crisis_events (student_id, trigger_item_id)
                    values ('11111111-1111-4111-8111-111111111111', 'aaaaaaa1-0000-4000-8000-000000000003') $$,
  '23514', null, 'a retired item cannot raise an event');
select results_eq($$ select count(*)::int from public.crisis_items $$, $$ values (2) $$,
  'students see only active crisis items');
reset role;

-- The disclosed copy came from the database
select results_eq(
  $$ select disclosed from public.crisis_events where student_id = '11111111-1111-4111-8111-111111111111' $$,
  $$ values ('{"full_name":"Ana Reyes","grade_level":12,"section":"HUMSS-A","class_adviser":"Mr. Ramon Cruz"}'::jsonb) $$,
  'disclosed holds exactly name, grade, section, adviser');

-- Guidance at aal2 reads events; at aal1 does not; admin never
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select results_eq($$ select count(*)::int from public.crisis_events $$, $$ values (2) $$, 'guidance reads crisis events');
select throws_ok($$ update public.crisis_events set protocol_ref = 'x' $$, '42501', null, 'events cannot be edited');
select throws_ok($$ delete from public.crisis_events $$, '42501', null, 'events cannot be deleted');
reset role;
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select is_empty($$ select 1 from public.crisis_events $$, 'guidance without the second factor reads nothing');
reset role;

-- Even the service role cannot change an event
set local role service_role;
select throws_ok($$ delete from public.crisis_events $$, '42501', null, 'service role cannot delete events');
reset role;

select * from finish();
rollback;
```

**`supabase/tests/04_support_requests.test.sql`**

```sql
-- Phase 01 · Support requests, triage decisions, and the audit they produce (Tables 9, 10, 17)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- A check-in for Ana so the request can copy c1..c4
insert into public.checkins (id, student_id, c1, c2, c3, c4, mood, stress, note)
values ('ccccccc1-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 4, 3, 2, 3, 2, 4, 'private');

-- Students cannot create requests directly, nor call the creation RPC
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select throws_ok($$ insert into public.support_requests (student_id, disclosed, concern_type)
                    values ('11111111-1111-4111-8111-111111111111', '{}', 'academic') $$,
  '42501', null, 'students cannot insert support requests directly');
select throws_ok($$ select public.create_support_request('11111111-1111-4111-8111-111111111111',
                    'ccccccc1-0000-4000-8000-000000000001', null, 'academic', 3.0, 'P2', '{}') $$,
  '42501', null, 'students cannot call create_support_request');
reset role;

-- The Edge Function (service role) creates request + triage atomically
set local role service_role;
select lives_ok($$ select public.create_support_request('11111111-1111-4111-8111-111111111111',
                   'ccccccc1-0000-4000-8000-000000000001', 'please call me', 'academic', 3.1300, 'P2',
                   '{"fired":[]}') $$, 'service role creates a request');
select throws_ok($$ select public.create_support_request('11111111-1111-4111-8111-111111111111',
                    null, null, 'academic', null, 'FR', '{}') $$,
  '40001', null, 'a stale (not latest) check-in id is refused');
select throws_ok($$ select public.create_support_request('33333333-3333-4333-8333-333333333333',
                    null, null, 'family', null, 'FR', '{}') $$,
  '42501', null, 'a student without Tier 2 cannot send a request');
select throws_ok($$ select public.create_support_request('11111111-1111-4111-8111-111111111111',
                    'ccccccc1-0000-4000-8000-000000000001', null, 'future', 3.0, 'P2', '{}') $$,
  '23514', null, 'concern_type must be one of the four Table 9 values');
select throws_ok($$ insert into public.triage_decisions (request_id, score, band)
                    select id, 1, 'yellow' from public.support_requests limit 1 $$,
  '23514', null, 'band cannot carry a colour (2.1.6.2.6)');
reset role;

select results_eq(
  $$ select disclosed from public.support_requests $$,
  $$ values ('{"full_name":"Ana Reyes","grade_level":12,"section":"HUMSS-A","class_adviser":"Mr. Ramon Cruz","c1":4,"c2":3,"c3":2,"c4":3}'::jsonb) $$,
  'disclosed holds name, grade, section, adviser, c1-c4 and nothing else (no mood, stress, or check-in note)');

-- Guidance reads the list columns but never the note directly
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select results_eq($$ select status from public.support_requests $$, $$ values ('pending') $$, 'guidance reads the request');
select throws_ok($$ select note from public.support_requests $$, '42501', null, 'the note is not directly selectable');
select results_eq($$ select (public.open_support_request(id) ->> 'note') from public.support_requests $$,
  $$ values ('please call me') $$, 'open_support_request returns the note');
select results_eq($$ select action from public.staff_access_audit $$, $$ values ('view_request') $$,
  'opening a request writes view_request to the audit trail');

-- Status and follow-up changes are audited by the database
select lives_ok($$ update public.support_requests set status = 'reviewed' $$, 'guidance changes status');
select lives_ok($$ update public.support_requests set status = 'referred' $$, 'guidance marks as referred');
select lives_ok($$ update public.support_requests set follow_up_at = now() + interval '2 days' $$, 'guidance sets a follow-up date');
-- (inside one test transaction now() is constant, so compare as a sorted set)
select results_eq($$ select action from public.staff_access_audit order by action $$,
  $$ values ('follow_up'), ('referral'), ('state_change'), ('view_request') $$,
  'each change wrote exactly one audit row with the right action');
select throws_ok($$ update public.support_requests set concern_type = 'peer' $$, '42501', null, 'concern type cannot be edited');
select throws_ok($$ update public.support_requests set disclosed = '{}' $$, '42501', null, 'disclosed copy cannot be edited');
select throws_ok($$ delete from public.support_requests $$, '42501', null, 'requests cannot be deleted');
select throws_ok($$ update public.triage_decisions set band = 'P1' $$, '42501', null, 'triage decisions cannot be edited');
reset role;

-- The student cannot read requests (theirs or anyone's), and cannot open one
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select is_empty($$ select 1 from public.support_requests $$, 'students cannot read support requests');
select is_empty($$ select 1 from public.triage_decisions $$, 'students cannot read triage decisions');
select throws_ok($$ select public.open_support_request(gen_random_uuid()) $$, '42501', null, 'students cannot open requests');
reset role;

-- Administrator cannot read request contents
set local request.jwt.claims = '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select is_empty($$ select 1 from public.support_requests $$, 'admin cannot read support requests');
select throws_ok($$ select public.open_support_request(gen_random_uuid()) $$, '42501', null, 'admin cannot open requests');
select results_eq($$ select count(*)::int from public.staff_access_audit $$, $$ values (4) $$,
  'admin reads the audit trail rows');
reset role;

select * from finish();
rollback;
```

**`supabase/tests/05_office_tags_audit.test.sql`**

```sql
-- Phase 01 · Office tags are staff-only; the audit trail is append-only (Tables 13, 17; 2.1.6.2.6; 2.1.6.2.8)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

set local role service_role;
do $$ begin perform public.create_support_request('11111111-1111-4111-8111-111111111111', null, null, 'wellness', null, 'FR', '{}'); end $$;
reset role;

-- Guidance assigns a tag; the database records who, when, and audits it
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select lives_ok($$ insert into public.office_tags (request_id, tag) select id, 'yellow' from public.support_requests $$,
  'guidance assigns an office tag');
select throws_ok($$ insert into public.office_tags (request_id, tag, assigned_by)
                    select id, 'red', '66666666-6666-4666-8666-666666666666' from public.support_requests $$,
  '42501', null, 'assigned_by cannot be supplied by the client');
select throws_ok($$ insert into public.office_tags (request_id, tag) select id, 'P1' from public.support_requests $$,
  '23514', null, 'only the three office tags are allowed');
select results_eq($$ select assigned_by from public.office_tags $$,
  $$ values ('55555555-5555-4555-8555-555555555555'::uuid) $$, 'assigned_by is the signed-in staff member');
select results_eq($$ select action from public.staff_access_audit $$, $$ values ('tag') $$, 'the tag was audited');
select throws_ok($$ update public.office_tags set tag = 'red' $$, '42501', null, 'tags cannot be edited');
select throws_ok($$ delete from public.office_tags $$, '42501', null, 'tags cannot be deleted');

-- Audit rows: insert only for guidance's own actor id; never updated or deleted
select throws_ok($$ insert into public.staff_access_audit (actor_id, request_id, action)
                    select '66666666-6666-4666-8666-666666666666', id, 'view_request' from public.support_requests $$,
  '42501', null, 'guidance cannot write audit rows as someone else');
select throws_ok($$ insert into public.staff_access_audit (actor_id, request_id, action)
                    select '55555555-5555-4555-8555-555555555555', id, 'crisis_acknowledged' from public.support_requests $$,
  '23514', null, 'a crisis action must point at a crisis event');
select throws_ok($$ update public.staff_access_audit set action = 'tag' $$, '42501', null, 'guidance cannot edit audit rows');
select throws_ok($$ delete from public.staff_access_audit $$, '42501', null, 'guidance cannot delete audit rows');
reset role;

-- Administrator cannot tag and cannot edit or delete audit rows
set local request.jwt.claims = '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select throws_ok($$ insert into public.office_tags (request_id, tag) values (gen_random_uuid(), 'green') $$,
  '42501', null, 'admin cannot assign office tags');
select throws_ok($$ delete from public.staff_access_audit $$, '42501', null, 'admin cannot delete audit rows');
reset role;

-- Student cannot tag
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select throws_ok($$ insert into public.office_tags (request_id, tag) values (gen_random_uuid(), 'green') $$,
  '42501', null, 'students cannot assign office tags');
select is_empty($$ select 1 from public.office_tags $$, 'students cannot read office tags');
reset role;

-- Not even the service role can change the audit trail
set local role service_role;
select throws_ok($$ update public.staff_access_audit set action = 'tag' $$, '42501', null, 'service role cannot edit audit rows');
select throws_ok($$ delete from public.staff_access_audit $$, '42501', null, 'service role cannot delete audit rows');
select throws_ok($$ truncate public.staff_access_audit $$, '42501', null, 'audit trail cannot be truncated');
reset role;

select * from finish();
rollback;
```

**`supabase/tests/06_resources_items_staff.test.sql`**

```sql
-- Phase 01 · Resources, crisis items, staff accounts (Tables 12, 15, 16)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Tier 1: anyone reads published resources only
set local role anon;
select results_eq($$ select count(*)::int from public.resources $$, $$ values (4) $$, 'anon reads only published resources');
select throws_ok($$ insert into public.resources (title, url, attributes) values ('x', 'https://a.b', '{}') $$,
  '42501', null, 'anon cannot write resources');
reset role;

set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select throws_ok($$ insert into public.resources (title, url, attributes)
                    values ('Guide', 'https://example.org/g', '{"school_work":1,"home_family":0,"future":0,"managing":0}') $$,
  '42501', null, 'guidance cannot write resources');
reset role;

set local request.jwt.claims = '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select results_eq($$ select count(*)::int from public.resources $$, $$ values (5) $$, 'admin reads drafts too');
select lives_ok($$ insert into public.resources (title, url, attributes)
                   values ('New guide', 'https://example.org/new',
                           '{"school_work":2,"home_family":0,"future":3,"managing":0}') $$, 'admin adds a draft');
select results_eq($$ select verified_at is null from public.resources where title = 'New guide' $$,
  $$ values (true) $$, 'a new resource without a verifier is unpublished');
select lives_ok($$ update public.resources set verified_by = '55555555-5555-4555-8555-555555555555'
                   where title = 'New guide' $$, 'admin publishes it');
select results_eq($$ select verified_at is not null from public.resources where title = 'New guide' $$,
  $$ values (true) $$, 'publishing stamps verified_at');
select throws_ok($$ insert into public.resources (title, url, attributes)
                    values ('Bad', 'https://example.org/b', '{"school_work":7,"home_family":0,"future":0,"managing":0}') $$,
  '23514', null, 'attribute values must be 0-5');
select throws_ok($$ insert into public.resources (title, url, attributes)
                    values ('Bad', 'https://example.org/b', '{"school_work":0,"home_family":0,"future":0,"managing":0}') $$,
  '23514', null, 'an all-zero vector is rejected');
select throws_ok($$ insert into public.resources (title, url, attributes)
                    values ('Bad', 'https://example.org/b', '{"school_work":1,"home":1}') $$,
  '23514', null, 'only the four area keys are allowed');
select throws_ok($$ insert into public.resources (title, url, attributes)
                    values ('Bad', 'http://example.org/b', '{"school_work":1,"home_family":0,"future":0,"managing":0}') $$,
  '23514', null, 'links must be https');

-- Crisis items: admin publishes and retires, never edits or deletes
select lives_ok($$ insert into public.crisis_items (label, protocol_ref, set_version)
                   values ('[[GUIDANCE:crisis_item_4]]', '[[GUIDANCE:crisis_protocol_step_4]]', 'v0-placeholder') $$,
  'admin publishes a crisis item');
select lives_ok($$ update public.crisis_items set is_active = false where label = '[[GUIDANCE:crisis_item_4]]' $$,
  'admin retires a crisis item');
select throws_ok($$ update public.crisis_items set is_active = true where label = '[[GUIDANCE:crisis_item_4]]' $$,
  '42501', null, 'a retired item cannot be reactivated');
select throws_ok($$ update public.crisis_items set label = 'changed' $$, '42501', null, 'item labels cannot change');
select throws_ok($$ delete from public.crisis_items $$, '42501', null, 'items cannot be deleted');

-- Staff guard: an admin cannot deactivate or demote themselves
select throws_ok($$ update public.staff_accounts set is_active = false where id = '66666666-6666-4666-8666-666666666666' $$,
  '42501', null, 'admin cannot deactivate themselves');
select lives_ok($$ update public.staff_accounts set is_active = false where id = '55555555-5555-4555-8555-555555555555' $$,
  'admin deactivates a guidance account');
select throws_ok($$ insert into public.staff_accounts (id, role, display_name) values (gen_random_uuid(), 'guidance', 'X') $$,
  '42501', null, 'staff accounts are created only by the Edge Function (service role)');
reset role;

-- A deactivated guidance account loses access immediately
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select ok(not public.is_guidance(), 'a deactivated guidance account is not guidance');
reset role;

-- Guidance cannot manage accounts
set local request.jwt.claims = '{}';
update public.staff_accounts set is_active = true where id = '55555555-5555-4555-8555-555555555555';
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select results_eq($$ with u as (update public.staff_accounts set role = 'administrator'
                     where id = '55555555-5555-4555-8555-555555555555' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'guidance cannot change roles (update matches no rows)');
reset role;

select * from finish();
rollback;
```

**`supabase/tests/07_views_rpcs.test.sql`**

```sql
-- Phase 01 · Views and RPCs used by the UI (support_queue, crisis_channel, my_account)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Two requests for Ana (so each shows "has another open request") and a crisis event
insert into public.checkins (id, student_id, c1, c2, c3, c4)
values ('ccccccc1-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 5, 5, 1, 1);
set local role service_role;
do $$ begin perform public.create_support_request('11111111-1111-4111-8111-111111111111',
  'ccccccc1-0000-4000-8000-000000000002', null, 'academic', 3.8588, 'P1', '{"fired":[]}'); end $$;
do $$ begin perform public.create_support_request('11111111-1111-4111-8111-111111111111',
  'ccccccc1-0000-4000-8000-000000000002', null, 'family', 3.8588, 'P1', '{"fired":[]}'); end $$;
reset role;
insert into public.crisis_events (id, student_id, trigger_item_id)
values ('ddddddd1-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'aaaaaaa1-0000-4000-8000-000000000001');

set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select results_eq($$ select count(*)::int from public.support_queue where has_other_open_request $$, $$ values (2) $$,
  'both of Ana''s open requests show the other-open-request marker');
select results_eq($$ select band, full_name, section, class_adviser from public.support_queue limit 1 $$,
  $$ values ('P1'::text, 'Ana Reyes'::text, 'HUMSS-A'::text, 'Mr. Ramon Cruz'::text) $$, 'queue shows band and disclosed identity');
select hasnt_column('public', 'support_queue', 'note', 'the queue view has no note column');

-- Overdue: follow-up date in the past with no later contact
update public.support_requests set follow_up_at = now() - interval '1 day'
  where id = (select id from public.support_queue where concern_type = 'academic');
reset role;
-- the audit row for follow_up has created_at = now() (transaction time); move it back so a later contact can follow it
-- (test-only manipulation as superuser, bypassing the append-only trigger)
alter table public.staff_access_audit disable trigger staff_access_audit_no_update;
update public.staff_access_audit set created_at = now() - interval '2 days' where action = 'follow_up';
alter table public.staff_access_audit enable trigger staff_access_audit_no_update;
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select results_eq($$ select is_overdue from public.support_queue where concern_type = 'academic' $$, $$ values (true) $$,
  'a passed follow-up date with no contact since is overdue');
select lives_ok($$ update public.support_requests set status = 'reviewed'
                   where id = (select id from public.support_queue where concern_type = 'academic') $$,
  'guidance makes contact');
select results_eq($$ select is_overdue from public.support_queue where concern_type = 'academic' $$, $$ values (false) $$,
  'a state change after the follow-up was set clears overdue');
select results_eq($$ select first_contact_at is not null from public.support_queue where concern_type = 'academic' $$,
  $$ values (true) $$, 'first contact time is the first state change');

-- Crisis channel: acknowledge then resolve, both derived from the audit trail
select results_eq($$ select item_label, acknowledged_at is null from public.crisis_channel $$,
  $$ values ('[[GUIDANCE:crisis_item_1]]'::text, true) $$, 'channel shows the explicit item and no acknowledgement yet');
select throws_ok($$ select public.resolve_crisis_event('ddddddd1-0000-4000-8000-000000000001') $$,
  '23514', null, 'an event must be acknowledged before it is resolved');
select lives_ok($$ select public.acknowledge_crisis_event('ddddddd1-0000-4000-8000-000000000001') $$, 'guidance acknowledges');
select lives_ok($$ select public.acknowledge_crisis_event('ddddddd1-0000-4000-8000-000000000001') $$, 'acknowledging twice is harmless');
select lives_ok($$ select public.resolve_crisis_event('ddddddd1-0000-4000-8000-000000000001') $$, 'guidance resolves');
select results_eq($$ select acknowledged_by, resolved_by from public.crisis_channel $$,
  $$ values ('Guidance Associate (dev)'::text, 'Guidance Associate (dev)'::text) $$, 'channel shows who acknowledged and resolved');
select results_eq($$ select count(*)::int from public.staff_access_audit where crisis_event_id is not null $$,
  $$ values (2) $$, 'exactly one acknowledgement and one resolution were audited');
reset role;

-- Admin sees nothing in either view
set local request.jwt.claims = '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}';
set local role authenticated;
select is_empty($$ select 1 from public.support_queue $$, 'admin sees no queue');
select is_empty($$ select 1 from public.crisis_channel $$, 'admin sees no crisis channel');
reset role;

-- my_account
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select results_eq($$ select public.my_account() ->> 'kind', public.my_account() ->> 'tier2', public.my_account() ->> 'has_checkin' $$,
  $$ values ('student'::text, 'true'::text, 'true'::text) $$, 'student with consent: tier2 true');
reset role;
set local request.jwt.claims = '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select results_eq($$ select public.my_account() ->> 'parental', public.my_account() ->> 'tier2' $$,
  $$ values ('withdrawn'::text, 'false'::text) $$, 'withdrawn parental consent: tier2 false');
reset role;
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal1"}';
set local role authenticated;
select results_eq($$ select public.my_account() ->> 'kind' $$, $$ values ('guidance'::text) $$, 'guidance is recognised even at aal1');
reset role;
set local role anon;
select throws_ok($$ select public.my_account() $$, '42501', null, 'anon cannot call my_account');
reset role;

select * from finish();
rollback;
```

Run them:

```bash
npx supabase db reset   # always reset first: tests expect the seed
npm run test:db
```

Expected: 7 files, **142 tests, all `ok`**, no `not ok`, no `ERROR`. Per file: 01 → 26, 02 → 16, 03 → 14, 04 → 26, 05 → 18, 06 → 22, 07 → 20.

If a test fails, fix the migration, never the test. If you believe a test is wrong, write the question in `docs/questions.md` and stop.

---

## 11. Step 9 — Verify the repository

```bash
npm run verify
npm run check:placeholders
```

Expected:
- `lint` passes with no errors.
- `check:copy` prints the "nothing to check" message.
- `check:colours` prints `OK`.
- `test` (Vitest) runs `scripts/checks.test.js`: 8 tests pass.
- `build` succeeds.
- `docs/placeholders.md` lists the 6 crisis-item placeholders from `seed.sql`.

---

## 12. Step 10 — Hosted project (Jared, in the dashboards)

Do this once, after Steps 1–9 pass locally.

1. Supabase dashboard → New project. Name `hingaweb`. Region **Southeast Asia (Singapore)**. Plan **Free**. Save the database password in the team's password manager, not in the repo.
2. Authentication settings (00 Section 14): Confirm email **on**; Minimum password length **12**; MFA → TOTP **enabled**; JWT expiry **3600**. Site URL and redirect URLs are set in Phase 10 when the Vercel URL exists.
3. Link and push the migrations (no seed):

```bash
npx supabase login
npx supabase link --project-ref <project-ref-from-dashboard>
npx supabase db push
```

4. Check: dashboard → Table editor shows the 13 tables, each with a "RLS enabled" badge. Database → Publications → `supabase_realtime` includes `crisis_events` only.
5. **Never** run `seed.sql` or `npm run test:db` against the hosted project. `supabase db push` does not run the seed.

---

## 13. Data access contract (later phases must follow this exactly)

This is the only allowed way each role touches each table. "Direct" means supabase-js from the browser under RLS. A phase may not use any other path.

| Table / object | Student | Guidance (aal2) | Administrator (aal2) | Anonymous |
|---|---|---|---|---|
| `students` | read own (direct) | none | read all (direct) | none |
| `consent_records` | read own; insert own **assent** (direct) | none | read all; insert (parental or assent); update `status` to withdrawn (direct) | none |
| `checkins` | read own; insert own if Tier 2 (direct) | none | none | none |
| `prompt_events` | read own; insert own (direct) | none | none | none |
| `resource_views` | read own; insert own if Tier 2 (direct) | none | none | none |
| `resources` | read published (direct) | read published (direct) | read all; insert; update; delete (direct) | read published (direct) |
| `crisis_items` | read active (direct) | read all (direct) | read all; insert; retire via `is_active=false` (direct) | none |
| `crisis_events` | insert own: `{student_id, trigger_item_id}` only, **never chain `.select()`** (direct) | read via `crisis_channel` view; `log_crisis_view`, `acknowledge_crisis_event`, `resolve_crisis_event` RPCs | none | none |
| `support_requests` | none (created only by Phase 07 Edge Function → `create_support_request`) | list via `support_queue` view; open via `open_support_request` RPC; update `status`, `follow_up_at` (direct) | none | none |
| `triage_decisions` | none | read (via `open_support_request` / `support_queue`) | none | none |
| `office_tags` | none | insert `{request_id, tag}`; read (direct) | none | none |
| `staff_access_audit` | none | read (direct); writes happen automatically | read (direct) | none |
| `staff_accounts` | none | read own row (any aal); read all at aal2 | read all; update `role`, `is_active`, `display_name` (direct); create via Phase 09 Edge Function | none |
| `my_account()` RPC | yes | yes | yes | no |

RPC return shapes the UI relies on:

- `my_account()` → student: `{ kind: 'student', full_name, grade_level, section, class_adviser, assent: 'granted'|'withdrawn'|'none', parental: 'granted'|'withdrawn'|'none', tier2: boolean, has_checkin: boolean }`; staff: `{ kind: 'guidance'|'administrator', is_active, display_name }`; signed-in with neither row: `{ kind: 'none' }`.
- `open_support_request(id)` → `{ id, created_at, status, concern_type, follow_up_at, note, disclosed: { full_name, grade_level, section, class_adviser, c1, c2, c3, c4 }, triage: { score, band, guardrails, computed_at } | null, office_tag: { tag, assigned_at, assigned_by } | null, has_other_open_request, viewed_at }`.
- `support_queue` view columns: `id, created_at, status, concern_type, follow_up_at, full_name, grade_level, section, class_adviser, band, has_other_open_request, first_contact_at, is_overdue`.
- `crisis_channel` view columns: `id, created_at, full_name, grade_level, section, class_adviser, protocol_ref, item_label, item_set_version, acknowledged_at, acknowledged_by, resolved_at, resolved_by`.

Error codes the UI must handle (Postgres `code` on the supabase-js error):

| Code | Meaning | Where |
|---|---|---|
| `42501` | Not allowed (RLS, missing privilege, or guard trigger) | anywhere |
| `23514` | A rule was broken (CHECK, retired crisis item, resolve before acknowledge) | forms, crisis |
| `23502` | Required value missing | forms |
| `40001` | `stale_checkin`: a newer check-in exists | Phase 07 |
| `P0002` | Not found | Phase 08 |

---

## 14. Screens in this phase

None. This phase creates no routes, screens, components, or UI copy. The placeholder `src/main.jsx` renders the word "HingaWeb" only so the build has an entry point.

---

## 15. Must never (this phase)

1. Never add a table, column, enum value, or CHECK value beyond what is written here. There are exactly 13 tables (D-02: no `referral_notes`).
2. Never add an UPDATE or DELETE policy to `staff_access_audit`, `crisis_events`, `triage_decisions`, `office_tags`, or `crisis_items` delete.
3. Never grant SELECT on `support_requests.note` to any client role.
4. Never give the guidance role any policy on `students`, `checkins`, `prompt_events`, `resource_views`, or `consent_records`.
5. Never give the administrator any policy on `checkins`, `prompt_events`, `resource_views`, `support_requests`, `triage_decisions`, `office_tags`, or `crisis_events`.
6. Never let a client supply `disclosed`, `created_at`, `assigned_by`, `verified_at`, `signed_at`, `withdrawn_at`, or `status` on insert.
7. Never write a function that reads `checkins.note` or `support_requests.note` other than `open_support_request()` returning it unchanged.
8. Never put a colour word in any migration except `*_office_tags.sql`.
9. Never require consent for a crisis event insert (safety is never gated).
10. Never run `seed.sql` or the pgTAP tests against the hosted project.
11. Never edit a committed migration. Add a new one.
12. Never weaken a test to make it pass.

---

## 16. Acceptance checklist

Run in order. Every item must pass. Record the result in the commit message `phase-01: acceptance passed (checks 1–14)`.

| # | Check | How to test | Pass when |
|---|---|---|---|
| 1 | Exact versions installed | `npm ls --depth=0` | every package matches `package.json`; no errors |
| 2 | Node version | `node --version` | `v24.21.0` |
| 3 | Local stack starts | `npx supabase start` | prints API URL and publishable key |
| 4 | Migrations and seed apply | `npx supabase db reset` | finishes with no `ERROR` |
| 5 | Exactly 13 tables | `psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -c "select count(*) from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'"` | 13 |
| 6 | RLS enabled everywhere | Studio → each table shows RLS enabled | all 13 |
| 7 | All RLS tests pass | `npx supabase db reset && npm run test:db` | 142 tests, all ok |
| 8 | Seed students created by the trigger | Studio → `students` | 4 rows (Ana Reyes, Miguel Tan, Paolo Diaz, Sam Villanueva) |
| 9 | Realtime publication | Studio → Database → Publications → `supabase_realtime` | contains `crisis_events` only |
| 10 | Repository checks | `npm run verify` | all steps pass |
| 11 | Placeholder list | `npm run check:placeholders` then open `docs/placeholders.md` | 6 rows, all `GUIDANCE` |
| 12 | Pilot build is blocked | `node scripts/check-placeholders.js --strict; echo $?` | prints two "blocked" reasons and `1` |
| 13 | Colour rule | `npm run check:colours` (it scans every migration) | prints `OK` |
| 14 | Hosted project | Step 10 items 3–4 | 13 tables with RLS; publication has `crisis_events` |
