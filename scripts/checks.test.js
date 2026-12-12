import { describe, it, expect } from 'vitest';
import { demoViolations, findViolations } from './check-copy.js';
import { DEMO_DIRECTORY, DEMO_SITE } from '../src/content/demo-content.js';
import { scanFile } from './check-colour-words.js';
import { PLACEHOLDER, checkinItemProblems } from './check-placeholders.js';
import * as checkinItems from '../src/config/checkin-items.js';

describe('check-copy', () => {
  it('flags diagnostic and scoring words in student copy', () => {
    const v = findViolations({ checkin: { a: 'Your score is ready', b: 'Signs of anxiety' } }, []);
    expect(v.map((x) => x.key)).toEqual(['checkin.a', 'checkin.b']);
  });
  it('lets staff copy use priority words', () => {
    expect(findViolations({ staff: { queue: { a: 'P1 requests first' } } }, [])).toEqual([]);
  });
  it('treats guidance.* (Phase 08 dashboard) as staff copy, but still bans diagnostic words there', () => {
    expect(
      findViolations({ guidance: { queue: { a: 'P1 first; For Review; score S' } } }, []),
    ).toEqual([]);
    expect(findViolations({ guidance: { a: 'possible depression' } }, [])).toHaveLength(1);
    expect(findViolations({ guidancex: { a: 'P1 first' } }, [])).toHaveLength(1);
  });
  it('honours the exact-sentence allowlist', () => {
    const s = 'It is not a diagnosis and it is not a replacement for talking to someone.';
    expect(findViolations({ landing: { a: s } }, [s])).toEqual([]);
  });
});

describe('check-copy: demo content follows the student rules (13 December)', () => {
  it('passes the demo content as it is', () => {
    expect(demoViolations(DEMO_SITE, DEMO_DIRECTORY)).toEqual([]);
  });
  it('flags a banned word anywhere in it, hotline entries included', () => {
    const v = demoViolations(
      { officeHoursText: 'Mon–Fri' },
      {
        external: { description: 'Private counselling and psychological assessment' },
        hotlines: [{ name: 'Line', note: 'Free crisis screening' }],
      },
    );
    expect(v.map((x) => x.key)).toEqual([
      'demo.directory.external.description',
      'demo.directory.hotlines.0.note',
    ]);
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

describe('check-placeholders --strict: the check-in questions (Dec 2026 Phase 3)', () => {
  const q = (column, status) => (status === undefined ? { column } : { column, status });

  it('refuses any question the guidance office has not approved, or that has no status', () => {
    expect(
      checkinItemProblems({
        CHECKIN_ITEMS_STATUS: 'final',
        CHECKIN_ITEMS: [q('c1', 'approved'), q('c2', 'pending_guidance_approval'), q('c3')],
      }),
    ).toEqual([
      'checkin-items.js: 2 question(s) not approved by the guidance office (c2: pending_guidance_approval, c3: no status)',
    ]);
  });

  it('still refuses a form that is not final, and a form with no questions', () => {
    expect(
      checkinItemProblems({
        CHECKIN_ITEMS_STATUS: 'provisional',
        CHECKIN_ITEMS: [q('c1', 'approved')],
      }),
    ).toEqual(["checkin-items.js CHECKIN_ITEMS_STATUS is not 'final' (co-design not applied)"]);
    expect(checkinItemProblems({ CHECKIN_ITEMS_STATUS: 'final', CHECKIN_ITEMS: [] })).toEqual([
      'checkin-items.js has no questions',
    ]);
  });

  it('passes only a final form whose questions are all approved', () => {
    expect(
      checkinItemProblems({
        CHECKIN_ITEMS_STATUS: 'final',
        CHECKIN_ITEMS: [q('c1', 'approved'), q('mood', 'approved')],
      }),
    ).toEqual([]);
  });

  it('names every question that is still waiting in the real config', () => {
    const waiting = checkinItems.unapprovedItems();
    const problems = checkinItemProblems(checkinItems).join('\n');
    for (const i of waiting) expect(problems).toContain(`${i.column}: ${i.status}`);
  });
});
