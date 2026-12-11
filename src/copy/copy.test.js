import { describe, it, expect } from 'vitest';
import { t, tCount } from './index.js';
import { en } from './en.js';
import { findViolations } from '../../scripts/check-copy.js';
import { ALLOWLIST } from './allowlist.js';

describe('t()', () => {
  it('returns text and fills {tokens}', () => {
    expect(t('auth.code.lead', { email: 'a@b.test' })).toBe(
      'We sent a 6-digit code to a@b.test. It works for 10 minutes.',
    );
  });
  it('throws on a missing key during development and tests', () => {
    expect(() => t('no.such.key')).toThrow('Missing copy key: no.such.key');
  });
});

describe('tCount() (Dec 2026 Phase 2)', () => {
  it('uses the "one" text for 1 and the "other" text for every other count', () => {
    expect(tCount('common.characters.left', 1)).toBe('1 character left');
    expect(tCount('common.characters.left', 0)).toBe('0 characters left');
    expect(tCount('common.characters.left', 995)).toBe('995 characters left');
  });
});

describe('copy rules (00 Section 10.3)', () => {
  it('en.js has no banned words', () => {
    expect(findViolations(en, ALLOWLIST)).toEqual([]);
  });
});
