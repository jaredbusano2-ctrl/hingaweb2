import { describe, it, expect } from 'vitest';
import {
  CHECKIN_ITEMS,
  CHECKIN_ITEMS_STATUS,
  DOING_WELL_MIN,
  checkinSteps,
  isDoingWell,
  savedColumns,
  storedValue,
  tappedValue,
} from './checkin-items.js';
import { checkinCopy } from '../copy/en/checkin.js';

describe('check-in items (00 Section 6.3; D-08, D-09)', () => {
  it('has the six columns and a known status', () => {
    expect(CHECKIN_ITEMS.map((i) => i.column)).toEqual(['c1', 'c2', 'c3', 'c4', 'mood', 'stress']);
    // 'final' only after co-design (2.1.5.1.3); build:pilot checks it (Phase 10: test accepts both).
    expect(['provisional', 'final']).toContain(CHECKIN_ITEMS_STATUS);
  });

  it('every item has English text', () => {
    for (const i of CHECKIN_ITEMS) {
      const key = i.textKey.split('.').pop();
      expect(checkinCopy.items[key]).toBeTruthy();
    }
  });

  it('only C4 is reverse-coded: tapping "Very much" (5) stores 1', () => {
    expect(CHECKIN_ITEMS.filter((i) => i.reverseCoded).map((i) => i.column)).toEqual(['c4']);
    const c4 = CHECKIN_ITEMS[3];
    expect([1, 2, 3, 4, 5].map((v) => storedValue(c4, v))).toEqual([5, 4, 3, 2, 1]);
    expect([1, 2, 3, 4, 5].map((v) => tappedValue(c4, storedValue(c4, v)))).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(storedValue(CHECKIN_ITEMS[0], 5)).toBe(5);
  });
});

describe('Rizalian Wellness Check branching (Phase 13; provisional)', () => {
  const path = (answers) => checkinSteps(answers).map((s) => s.column ?? s.stage);

  it('asks mood first; until it is answered the full path shows', () => {
    expect(path({})).toEqual(['mood', 'c1', 'c2', 'c3', 'c4', 'stress', 'safety', 'note']);
  });

  it('"Good" or "Very good" is doing well: mood, then the note; only mood is saved', () => {
    expect(DOING_WELL_MIN).toBe(4);
    for (const mood of [4, 5]) {
      expect(isDoingWell({ mood })).toBe(true);
      expect(path({ mood })).toEqual(['mood', 'note']);
      expect(savedColumns({ mood, c1: 3, stress: 2 })).toEqual(['mood']);
    }
  });

  it('"Okay" or lower asks the concerns, coping, stress, and safety, and saves all six', () => {
    for (const mood of [1, 2, 3]) {
      expect(isDoingWell({ mood })).toBe(false);
      expect(checkinSteps({ mood }).map((s) => s.stage)).toEqual([
        'feeling',
        'concerns',
        'concerns',
        'concerns',
        'concerns',
        'concerns',
        'safety',
        'note',
      ]);
      expect(savedColumns({ mood })).toEqual(['mood', 'c1', 'c2', 'c3', 'c4', 'stress']);
    }
  });
});
