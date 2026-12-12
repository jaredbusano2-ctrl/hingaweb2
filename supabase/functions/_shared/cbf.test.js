import { describe, it, expect } from 'vitest';
import {
  cosine,
  primaryAttribute,
  rankResources,
  toResourceVector,
  toStudentVector,
} from './cbf.js';

const res = (id, title, a) => ({
  id,
  title,
  url: `https://example.org/${id}`,
  attributes: { school_work: a[0], home_family: a[1], future: a[2], managing: a[3] },
});

describe('Equation 2 (2.2.2.4)', () => {
  it('matches the manuscript micro-example to 4 decimals', () => {
    expect(cosine([4, 1], [5, 1]).toFixed(4)).toBe('0.9989');
    expect(cosine([4, 1], [1, 5]).toFixed(4)).toBe('0.4281');
  });

  it('is 0 for an all-zero vector and 1 for parallel vectors', () => {
    expect(cosine([0, 0, 0, 0], [1, 2, 3, 4])).toBe(0);
    expect(cosine([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1, 12);
  });

  it('maps c1..c4 to school_work, home_family, future, managing', () => {
    expect(toStudentVector({ c1: 5, c2: 4, c3: 3, c4: 2, mood: 1, stress: 1 })).toEqual([
      5, 4, 3, 2,
    ]);
    expect(toResourceVector({ managing: 4, future: 3, home_family: 2, school_work: 1 })).toEqual([
      1, 2, 3, 4,
    ]);
  });

  it('names the primary area, ties to the earlier one', () => {
    expect(primaryAttribute({ school_work: 1, home_family: 5, future: 5, managing: 0 })).toBe(
      'home_family',
    );
  });
});

describe('rankResources', () => {
  const library = [
    res('a', 'Talking to family about money worries', [1, 5, 1, 1]),
    res('b', 'Managing exam pressure', [5, 1, 1, 2]),
    res('c', 'Thinking about life after senior high', [1, 1, 5, 1]),
    res('d', 'When everything feels like too much', [1, 1, 1, 5]),
  ];

  it('puts topically congruent guides first (validation in 2.2.2.4)', () => {
    const order = rankResources({ c1: 5, c2: 1, c3: 1, c4: 1 }, library).map((r) => r.id);
    expect(order[0]).toBe('b');
    expect(rankResources({ c1: 1, c2: 5, c3: 1, c4: 1 }, library)[0].id).toBe('a');
    expect(rankResources({ c1: 1, c2: 1, c3: 1, c4: 5 }, library)[0].id).toBe('d');
  });

  it('breaks ties by title, then id', () => {
    const tied = [res('z', 'B title', [1, 1, 1, 1]), res('y', 'A title', [2, 2, 2, 2])];
    expect(rankResources({ c1: 3, c2: 3, c3: 3, c4: 3 }, tied).map((r) => r.id)).toEqual([
      'y',
      'z',
    ]);
  });

  it('breaks ties by the newest approval first (verified_at), then title, then id (Dec 2026 Phase 4)', () => {
    const at = (r, verified_at) => ({ ...r, verified_at });
    const even = { c1: 3, c2: 3, c3: 3, c4: 3 }; // every guide below is an exact tie for it
    const tied = [
      at(res('a', 'A title', [1, 1, 1, 1]), '2026-12-01T08:00:00+00:00'),
      at(res('b', 'B title', [2, 2, 2, 2]), '2026-12-10T08:00:00.123456+00:00'),
      at(res('c', 'C title', [3, 3, 3, 3]), '2026-12-05T08:00:00+00:00'),
    ];
    expect(rankResources(even, tied).map((r) => r.id)).toEqual(['b', 'c', 'a']);
    // The same approval time falls back to title, then id.
    const same = '2026-12-10T08:00:00+00:00';
    const twins = [at(res('z', 'B', [1, 1, 1, 1]), same), at(res('y', 'A', [1, 1, 1, 1]), same)];
    expect(rankResources(even, twins).map((r) => r.id)).toEqual(['y', 'z']);
    // A guide without an approval time sorts after the approved ones (the handler drops it anyway).
    expect(rankResources(even, [res('n', 'A first', [1, 1, 1, 1]), ...tied])[3].id).toBe('n');
  });

  it('similarities that differ only by rounding are a tie, so the newest approval still wins', () => {
    // Managing 1 and managing 5 match every student equally, but for (4,5,2,3) the two cosines
    // come out one unit in the last place apart.
    expect(cosine([4, 5, 2, 3], [0, 0, 0, 1])).not.toBe(cosine([4, 5, 2, 3], [0, 0, 0, 5]));
    const one = {
      ...res('one', 'A: managing 1', [0, 0, 0, 1]),
      verified_at: '2026-12-01T00:00:00Z',
    };
    const five = {
      ...res('five', 'B: managing 5', [0, 0, 0, 5]),
      verified_at: '2026-12-10T00:00:00Z',
    };
    const student = { c1: 4, c2: 5, c3: 2, c4: 3 };
    expect(rankResources(student, [one, five]).map((r) => r.id)).toEqual(['five', 'one']);
    expect(rankResources(student, [five, one]).map((r) => r.id)).toEqual(['five', 'one']);
  });

  it('the closest real difference on the 0-5 scales (about 2.5e-6) is not a tie', () => {
    const closer = { ...res('closer', 'B', [2, 4, 4, 5]), verified_at: '2026-01-01T00:00:00Z' };
    const further = { ...res('further', 'A', [5, 5, 4, 4]), verified_at: '2026-12-12T00:00:00Z' };
    const student = { c1: 4, c2: 4, c3: 5, c4: 5 };
    expect(rankResources(student, [further, closer]).map((r) => r.id)).toEqual([
      'closer',
      'further',
    ]);
  });

  it('an approval time never outranks a closer match', () => {
    const older = {
      ...res('old', 'Closer, approved long ago', [5, 1, 1, 1]),
      verified_at: '2026-01-01T00:00:00Z',
    };
    const newer = {
      ...res('new', 'Further, approved today', [1, 5, 1, 1]),
      verified_at: '2026-12-12T00:00:00Z',
    };
    expect(rankResources({ c1: 5, c2: 1, c3: 1, c4: 1 }, [newer, older]).map((r) => r.id)).toEqual([
      'old',
      'new',
    ]);
  });

  // Table 8, the manuscript's worked example (data from the user, 2026-12-12): resource vectors
  // (C1, C2, C3, C4) and each cosine to 4 decimals, listed in the expected ranking order.
  describe('Table 8: the manuscript example', () => {
    const VECTORS = {
      R1: [5, 1, 2, 1],
      R2: [1, 5, 1, 2],
      R3: [2, 1, 5, 1],
      R4: [2, 2, 1, 5],
      R5: [4, 4, 1, 3],
    };
    const TABLE_8 = [
      {
        name: 'check-in 1 (4,5,2,3) ranks R5, R2, R4, R1, R3',
        checkin: [4, 5, 2, 3],
        expected: { R5: 0.9869, R2: 0.9043, R4: 0.8168, R1: 0.7821, R3: 0.6355 },
      },
      {
        name: 'check-in 2 (2,2,5,3) ranks R3, R4, R5, R1, R2',
        checkin: [2, 2, 5, 3],
        expected: { R3: 0.9423, R4: 0.741, R5: 0.7143, R1: 0.6928, R2: 0.6374 },
      },
    ];
    it.each(TABLE_8)('$name', ({ checkin, expected }) => {
      for (const [id, value] of Object.entries(expected)) {
        expect(cosine(checkin, VECTORS[id])).toBeCloseTo(value, 4);
      }
      const [c1, c2, c3, c4] = checkin;
      const resources = Object.entries(VECTORS).map(([id, v]) => res(id, id, v));
      expect(rankResources({ c1, c2, c3, c4 }, resources).map((r) => r.id)).toEqual(
        Object.keys(expected),
      );
    });
  });

  it('returns only id, title, url, area: never a similarity or a vector', () => {
    const out = rankResources(
      { c1: 5, c2: 1, c3: 1, c4: 1 },
      library.map((r) => ({ ...r, verified_at: '2026-12-01T00:00:00Z' })),
    );
    for (const r of out) expect(Object.keys(r).sort()).toEqual(['area', 'id', 'title', 'url']);
    expect(out.find((r) => r.id === 'b').area).toBe('school_work');
  });

  it('does not change the input', () => {
    const copy = structuredClone(library);
    rankResources({ c1: 1, c2: 1, c3: 5, c4: 1 }, library);
    expect(library).toEqual(copy);
  });
});
