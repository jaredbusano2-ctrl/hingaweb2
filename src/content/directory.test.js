import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  HOTLINES,
  GUIDANCE_OFFICE,
  REFERRAL_TARGETS,
  SPECIALISTS,
  emergencyHotline,
} from './directory.js';

describe('static directory (D-03, 1.4)', () => {
  it('has the four referral targets: guidance office, IPBM, external professionals, hotlines', () => {
    expect(GUIDANCE_OFFICE.id).toBe('guidance_office');
    expect(SPECIALISTS.map((s) => s.id)).toEqual(['ipbm', 'external_professionals']);
    expect(HOTLINES.length).toBeGreaterThanOrEqual(1);
  });
  it('the referral targets are exactly the values the database accepts (Phase 14)', () => {
    expect(REFERRAL_TARGETS).toEqual([
      'guidance_office',
      'ipbm',
      'external_professionals',
      'hotline',
    ]);
    const sql = readFileSync('supabase/migrations/20261206000200_contact_attempts.sql', 'utf8');
    const check = sql.match(/check \(referred_to in \(([^)]*)\)\)/);
    expect(check[1].match(/'([a-z_]+)'/g).map((v) => v.slice(1, -1))).toEqual(REFERRAL_TARGETS);
  });
  it('marks exactly one hotline as the emergency line', () => {
    expect(HOTLINES.filter((h) => h.emergency)).toHaveLength(1);
    expect(emergencyHotline()).toBeDefined();
  });
  it('gives every hotline a name, number, and dial value', () => {
    for (const h of HOTLINES) {
      expect(h.name && h.number && h.dial).toBeTruthy();
    }
  });
});
