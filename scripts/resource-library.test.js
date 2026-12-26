// The HingaWeb resource library (user request, 2026-12-24): its text, its tags, the 625-profile
// check, the captions on guide cards, and the drafts SQL.
import { describe, expect, it } from 'vitest';
import { RESOURCE_LIBRARY } from '../src/content/resource-library.js';
import { guideInfo } from '../src/content/guide-summaries.js';
import { findViolations } from './check-copy.js';
import { ATTRIBUTES, primaryAttribute } from '../supabase/functions/_shared/cbf.js';
import {
  DEMO_DRAFT_KEY,
  LIBRARY_TAGS,
  checkLibrary,
  libraryDraftSql,
  libraryGuides,
  top3,
} from './resource-library.js';

describe('resource library text', () => {
  it('has 16 to 20 guides, each with a unique key and https link', () => {
    expect(RESOURCE_LIBRARY.length).toBeGreaterThanOrEqual(16);
    expect(RESOURCE_LIBRARY.length).toBeLessThanOrEqual(20);
    expect(new Set(RESOURCE_LIBRARY.map((g) => g.key)).size).toBe(RESOURCE_LIBRARY.length);
    expect(new Set(RESOURCE_LIBRARY.map((g) => g.url)).size).toBe(RESOURCE_LIBRARY.length);
    for (const g of RESOURCE_LIBRARY) {
      expect(new URL(g.url).protocol).toBe('https:');
      expect(g.url.length).toBeLessThanOrEqual(500); // resources.url is varchar(500)
      expect(g.title.length).toBeGreaterThanOrEqual(2);
      expect(g.title.length).toBeLessThanOrEqual(160);
      expect(g.source.trim()).not.toBe('');
    }
  });

  it('gives each guide a 2 to 3 sentence summary', () => {
    for (const g of RESOURCE_LIBRARY) {
      const sentences = g.summary.split(/(?<=[.?!])\s+/).filter(Boolean);
      expect(sentences.length, g.key).toBeGreaterThanOrEqual(2);
      expect(sentences.length, g.key).toBeLessThanOrEqual(3);
    }
  });

  it('keeps titles and summaries free of clinical words (check:copy rules)', () => {
    // The same fields as check:copy: what students read. The link is the source's own address
    // (two UNICEF addresses contain "anxiety" and "anxious"), so it is not our copy.
    const copy = Object.fromEntries(
      RESOURCE_LIBRARY.map((g) => [
        g.key,
        { title: g.title, summary: g.summary, source: g.source },
      ]),
    );
    expect(findViolations({ resourceLibrary: copy }, [])).toEqual([]);
  });

  it('keeps the tags out of the browser file', () => {
    for (const g of RESOURCE_LIBRARY)
      expect(Object.keys(g).sort()).toEqual(['key', 'source', 'summary', 'title', 'url']);
  });

  it('shows each summary and source on the guide card, with or without a trailing slash', () => {
    for (const g of RESOURCE_LIBRARY) {
      expect(guideInfo(g.url)).toEqual({ summary: g.summary, source: g.source });
      const other = g.url.endsWith('/') ? g.url.slice(0, -1) : `${g.url}/`;
      expect(guideInfo(other)).toEqual({ summary: g.summary, source: g.source });
    }
    // The YoungMinds captions stay for the guides stored on staging.
    expect(
      guideInfo('https://www.youngminds.org.uk/young-person/coping-with-life/exam-stress/').source,
    ).toBe('YoungMinds');
  });
});

describe('resource library tags', () => {
  it('tags every guide with four whole numbers 0-5 and no two guides alike', () => {
    expect(Object.keys(LIBRARY_TAGS).sort()).toEqual(RESOURCE_LIBRARY.map((g) => g.key).sort());
    for (const tags of Object.values(LIBRARY_TAGS)) {
      expect(tags).toHaveLength(4);
      for (const v of tags) expect(Number.isInteger(v) && v >= 0 && v <= 5).toBe(true);
      // one clear main area, so the card's area chip is never a tie-break
      expect(tags.filter((v) => v === Math.max(...tags))).toHaveLength(1);
    }
    expect(new Set(Object.values(LIBRARY_TAGS).map(String)).size).toBe(RESOURCE_LIBRARY.length);
  });

  it('has at least 3 guides whose main area is each criterion', () => {
    for (const area of ATTRIBUTES) {
      const n = libraryGuides().filter((g) => primaryAttribute(g.attributes) === area).length;
      expect(n, area).toBeGreaterThanOrEqual(3);
    }
  });

  it('passes the 625-profile check for the full library and the demo set', () => {
    const all = libraryGuides();
    for (const guides of [all, all.filter((g) => g.key !== DEMO_DRAFT_KEY)]) {
      const r = checkLibrary(guides);
      expect(r.neverTop3).toEqual([]);
      expect(r.missingArea).toEqual([]);
    }
  });

  it('puts the physical activity guide first for a check-in mostly about coping', () => {
    expect(top3({ c1: 2, c2: 2, c3: 2, c4: 5 }, libraryGuides())[0]).toBe(
      'Move a little: short activity to ease stress',
    );
  });
});

describe('libraryDraftSql', () => {
  it('adds every guide as a draft, skipping links already stored', () => {
    const sql = libraryDraftSql();
    expect(sql).not.toMatch(/verified_by|verified_at/);
    expect(sql.match(/insert into public\.resources/g)).toHaveLength(RESOURCE_LIBRARY.length);
    expect(sql.match(/where not exists/g)).toHaveLength(RESOURCE_LIBRARY.length);
    expect(sql.startsWith('begin;')).toBe(true);
    expect(sql.trim().endsWith('commit;')).toBe(true);
  });
});
