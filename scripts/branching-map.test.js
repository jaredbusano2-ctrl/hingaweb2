import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.js';
import {
  QUESTIONS_OUT,
  renderMap,
  renderQuestionsForReview,
  screens,
  seedCrisisItems,
} from './branching-map.js';
import { CHECKIN_ITEMS, QUESTION_APPROVED, QUESTION_PENDING } from '../src/config/checkin-items.js';

const SEED = readFileSync(join(ROOT, 'supabase/seed.sql'), 'utf8');

describe('check-in branching map (Phase 13)', () => {
  it('reads the three v1-draft safety items from the seed, with their protocol steps', () => {
    const items = seedCrisisItems(SEED);
    expect(items.map((i) => i.version)).toEqual(['v1-draft', 'v1-draft', 'v1-draft']);
    expect(items.every((i) => i.protocol.trim().length >= 2)).toBe(true);
    expect(items[2].protocol).toMatch(/Child Protection Committee.*DSWD/);
  });

  it('the doing-well path is the opening question, the note, and the review; the other path has 9 screens', () => {
    expect(screens({ mood: 5 }).map((s) => s.column)).toEqual(['mood', 'note', '']);
    expect(screens({ mood: 3 }).map((s) => s.column)).toEqual([
      'mood',
      'c1',
      'c2',
      'c3',
      'c4',
      'stress',
      '',
      'note',
      '',
    ]);
    // Dec 2026 Phase 3: Save is on the review screen only.
    for (const mood of [3, 5]) {
      const all = screens({ mood });
      expect(all.at(-1).stage).toBe('Review');
      expect(all.at(-1).choices).toBe('Edit (any answer), then Save check-in');
      expect(all.slice(0, -1).some((s) => s.choices.includes('Save check-in'))).toBe(false);
    }
  });

  it('the map names its status, both paths, and every safety item', () => {
    const items = seedCrisisItems(SEED);
    const md = renderMap(items);
    expect(md).toMatch(/\*\*Status: PROVISIONAL\.\*\*/);
    expect(md).toContain('## Path 1: doing well (Good or Very good)');
    expect(md).toContain('## Path 2: not doing well (Very low, Low, Okay)');
    for (const i of items) expect(md).toContain(i.label);
    expect(md).toContain('```mermaid');
  });

  it('docs/branching.md is up to date (re-run node scripts/branching-map.js)', () => {
    const onDisk = readFileSync(join(ROOT, 'docs/branching.md'), 'utf8').replace(/\r\n/g, '\n');
    expect(onDisk).toBe(renderMap(seedCrisisItems(SEED)));
  });
});

describe('check-in questions for the guidance office review (Dec 2026 Phase 3)', () => {
  const tableRows = (md) => md.split('\n').filter((l) => /^\| \d/.test(l));

  it('is a table of step, question key, current wording, and status, one row per question', () => {
    const md = renderQuestionsForReview();
    expect(md).toContain('| Step | Question key | Current wording | Status |');
    const rows = tableRows(md);
    expect(rows).toHaveLength(CHECKIN_ITEMS.length);
    expect(rows[0]).toMatch(/^\| 1 \(Feeling\) \| `mood` \| How are you feeling\? \| `/);
    // In the order the longer path asks them, step 1 to 6.
    expect(rows.map((r) => r.split(' | ')[1])).toEqual(
      ['mood', 'c1', 'c2', 'c3', 'c4', 'stress'].map((k) => `\`${k}\``),
    );
    for (const r of rows) {
      const status = r.split(' | ')[3].replace(/[` |]/g, '');
      expect([QUESTION_PENDING, QUESTION_APPROVED]).toContain(status);
    }
  });

  it('shows each question with the status set in checkin-items.js', () => {
    const md = renderQuestionsForReview();
    for (const i of CHECKIN_ITEMS) expect(md).toContain(`| \`${i.column}\` |`);
    for (const i of CHECKIN_ITEMS)
      expect(tableRows(md).find((r) => r.includes(`\`${i.column}\``))).toContain(`\`${i.status}\``);
  });

  it(`${QUESTIONS_OUT} is up to date (re-run node scripts/branching-map.js)`, () => {
    const onDisk = readFileSync(join(ROOT, QUESTIONS_OUT), 'utf8').replace(/\r\n/g, '\n');
    expect(onDisk).toBe(renderQuestionsForReview());
  });
});
