import { describe, expect, it } from 'vitest';
import { FIELD_MAX, FIELD_MAX_BYTES, disclosedBytes } from './field-sizes.js';

// Dec 2026 (12 December). The numbers below are the ones supabase/tests/17_field_sizes.test.sql
// gets from the database for the same text, so the form and the database count alike.
describe('disclosedBytes', () => {
  it('counts UTF-8 bytes of the text as a JSON string, without the quotes', () => {
    expect(disclosedBytes('Ana Reyes')).toBe(9);
    expect(disclosedBytes('ñ')).toBe(2); // ñ
    expect(disclosedBytes('漢'.repeat(120))).toBe(360); // three-byte characters
    expect(disclosedBytes('\u{1F600}'.repeat(91))).toBe(364); // four-byte characters
  });
  it('counts escapes the way the copies store them', () => {
    expect(disclosedBytes('"')).toBe(2);
    expect(disclosedBytes('\\')).toBe(2);
    expect(disclosedBytes('\t')).toBe(2);
    expect(disclosedBytes(`Ana${'\u0001'.repeat(59)}`)).toBe(357);
    expect(disclosedBytes(`Ana${'\u0001'.repeat(60)}`)).toBe(363);
  });
});

describe('FIELD_MAX_BYTES', () => {
  it('allows 3 bytes a character, so printable text within FIELD_MAX always fits', () => {
    expect(FIELD_MAX_BYTES).toEqual({
      fullName: 3 * FIELD_MAX.fullName,
      section: 3 * FIELD_MAX.section,
      classAdviser: 3 * FIELD_MAX.classAdviser,
    });
    // The widest printable characters per UTF-16 unit (what maxLength counts): a three-byte
    // character, an escaped quote, and a four-byte character (two units).
    for (const ch of ['�', '"', '\u{1F600}']) {
      const text = ch.repeat(FIELD_MAX.fullName / ch.length);
      expect(text.length).toBe(FIELD_MAX.fullName);
      expect(disclosedBytes(text)).toBeLessThanOrEqual(FIELD_MAX_BYTES.fullName);
    }
  });
  it('keeps the largest crisis copy under 1 KB (72 bytes of keys, grade and punctuation)', () => {
    const largest =
      72 + FIELD_MAX_BYTES.fullName + FIELD_MAX_BYTES.section + FIELD_MAX_BYTES.classAdviser;
    expect(largest).toBe(972);
    expect(largest).toBeLessThanOrEqual(1024);
  });
});

describe('FIELD_MAX (12 December additions)', () => {
  it('has the data dictionary sizes for the link and the protocol step', () => {
    expect(FIELD_MAX.resourceUrl).toBe(500); // resources.url VARCHAR(500), Table 18
    expect(FIELD_MAX.protocolStep).toBe(500); // protocol_ref, Tables 13 and 14
  });
});
