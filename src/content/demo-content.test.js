// Demo mode (VITE_DEMO_CONTENT=true, docs/demo.md), decisions of 13 December: the real hotlines are
// labelled by network and never marked as samples; every fictional office detail says it is one.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { DEMO_DIRECTORY, DEMO_SITE } from './demo-content.js';

const SAMPLE = /\bsample\b|not a real|not the real/i;

describe('demo content', () => {
  it('lists the NCMH lines by network, then 911', () => {
    expect(DEMO_DIRECTORY.hotlines.map((h) => [h.number, h.dial])).toEqual([
      ['1553 (landline, toll-free nationwide)', '1553'],
      ['0917 899 8727 (Globe/TM)', '09178998727'],
      ['0919 057 1553 (Smart/TNT)', '09190571553'],
      ['911', '911'],
    ]);
  });

  it('never marks a real hotline as a sample', () => {
    for (const h of DEMO_DIRECTORY.hotlines) {
      expect(`${h.name} ${h.number} ${h.note}`).not.toMatch(SAMPLE);
    }
  });

  it('marks every fictional office detail as a sample', () => {
    const { guidance, ipbm, external } = DEMO_DIRECTORY;
    const details = {
      room: DEMO_SITE.officeLocation,
      hours: DEMO_SITE.officeHoursText,
      person: guidance.personInCharge,
      officePhone: guidance.phone,
      ipbmPhone: ipbm.phone,
      ipbmEmail: ipbm.email,
      clinicName: external.name,
      clinicPhone: external.phone,
      clinicEmail: external.email,
    };
    for (const [field, value] of Object.entries(details)) {
      expect(`${field}: ${value}`).toMatch(SAMPLE);
    }
  });

  it('keeps every dial value to digits, so the Call buttons work', () => {
    const dials = [...DEMO_DIRECTORY.hotlines.map((h) => h.dial), DEMO_DIRECTORY.guidance.dial];
    for (const d of dials) expect(d).toMatch(/^\d+$/);
  });
});

describe('the directory with and without demo mode', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function directoryWith(flag) {
    vi.stubEnv('VITE_DEMO_CONTENT', flag);
    vi.resetModules();
    return import('./directory.js');
  }

  it('demo mode shows the four lines, with 911 as the one emergency line', async () => {
    const { HOTLINES, emergencyHotline } = await directoryWith('true');
    expect(HOTLINES.map((h) => h.id)).toEqual([
      'hotline_mental_health',
      'hotline_mental_health_globe',
      'hotline_mental_health_smart',
      'hotline_emergency',
    ]);
    expect(HOTLINES.filter((h) => h.emergency)).toHaveLength(1);
    expect(emergencyHotline().number).toBe('911');
    expect(Object.isFrozen(HOTLINES[0])).toBe(true);
  });

  it('with the flag off, the hotlines stay the guidance office placeholders', async () => {
    const { HOTLINES } = await directoryWith('');
    expect(HOTLINES.map((h) => [h.id, h.number, h.emergency])).toEqual([
      ['hotline_mental_health', '[[GUIDANCE:hotline_1_number]]', false],
      ['hotline_emergency', '[[GUIDANCE:hotline_2_number]]', true],
    ]);
  });
});
