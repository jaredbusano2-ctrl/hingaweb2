import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.js';
import { renderMap, screens, seedCrisisItems } from './branching-map.js';

const SEED = readFileSync(join(ROOT, 'supabase/seed.sql'), 'utf8');

describe('check-in branching map (Phase 13)', () => {
  it('reads the three v1-draft safety items from the seed, with their protocol steps', () => {
    const items = seedCrisisItems(SEED);
    expect(items.map((i) => i.version)).toEqual(['v1-draft', 'v1-draft', 'v1-draft']);
    expect(items.every((i) => i.protocol.trim().length >= 2)).toBe(true);
    expect(items[2].protocol).toMatch(/Child Protection Committee.*DSWD/);
  });

  it('the doing-well path is the opening question and the note; the other path has 8 screens', () => {
    expect(screens({ mood: 5 }).map((s) => s.column)).toEqual(['mood', 'note']);
    expect(screens({ mood: 3 }).map((s) => s.column)).toEqual([
      'mood',
      'c1',
      'c2',
      'c3',
      'c4',
      'stress',
      '',
      'note',
    ]);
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
