import { describe, it, expect } from 'vitest';
import * as CONFIG from '../supabase/functions/_shared/scoring-config.js';
import { triage, firedGuardrails } from '../supabase/functions/_shared/saw.js';
import { allProfiles, bandUnder, grayZoneReport, renderReport } from './gray-zone-report.js';

const all = allProfiles();

describe('gray zone or floors first: options for the raters', () => {
  it("option A is exactly today's triage()", () => {
    expect(all.every((r) => bandUnder('A', r, CONFIG) === triage(r, CONFIG).band)).toBe(true);
  });
  it('B and C change only For Review profiles that have a floor fired', () => {
    for (const r of all) {
      const today = triage(r, CONFIG).band;
      if (today !== 'FR' || firedGuardrails(r, CONFIG.GUARDRAILS).length === 0) {
        expect(bandUnder('B', r, CONFIG)).toBe(today);
        expect(bandUnder('C', r, CONFIG)).toBe(today);
      }
    }
  });
  it('every option still bands all 625 profiles', () => {
    const rep = grayZoneReport(CONFIG);
    for (const o of ['A', 'B', 'C'])
      expect(Object.values(rep.totals[o]).reduce((s, n) => s + n, 0)).toBe(625);
  });
});

// Counts from the implementation plan (2026-12-04), with the provisional config only.
describe.runIf(CONFIG.PROVISIONAL === true)('provisional config (half-width 0.10)', () => {
  const rep = grayZoneReport(CONFIG);
  it('95 of 625 go to For Review; 72 of them have a floor fired', () => {
    expect(rep.forReview).toHaveLength(95);
    expect(rep.withFloor).toHaveLength(72);
    expect(rep.noFloor).toHaveLength(23);
  });
  it('18 sit beside P2_MIN and 54 beside P1_MIN', () => {
    expect(rep.nearP2).toHaveLength(18);
    expect(rep.nearP1).toHaveLength(54);
  });
  it('(1, 2, 2, 5) goes to For Review today and to P2 with the floors first', () => {
    const r = { c1: 1, c2: 2, c3: 2, c4: 5 };
    expect(bandUnder('A', r, CONFIG)).toBe('FR');
    expect(bandUnder('B', r, CONFIG)).toBe('P2');
    expect(bandUnder('C', r, CONFIG)).toBe('P2');
  });
  it('the brief names the example and all three options', () => {
    const md = renderReport(rep, CONFIG);
    expect(md).toContain('(1, 2, 2, 5)');
    expect(md).toMatch(/\*\*A\. .*\*\*B\. .*\*\*C\. /s);
  });
});
