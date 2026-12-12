import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  studentLogin,
  clearInbox,
  latestCode,
  localApi,
  passwordSession,
} from '../helpers/auth.js';

// Phase 12 · the journal (1.3.2.6). Check-in notes are read back only through my_journal().
// Dec 2026 Phase 2 (decision 3): the journal asks for a code of its own, even right after log in,
// and opens only for the tab that holds the key journal_unlock() returned: closing or reloading the
// tab, or logging out, locks it. Every code here is a real one from the local Supabase Auth inbox
// (Mailpit). Adds check-ins for student.full, so it runs once (desktop only).
test.describe.configure({ mode: 'serial' });
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'adds rows; runs once');
});

const EMAIL = 'student.full@example.test';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const OPEN_TEXT =
  /^Open in this tab until .*\. It locks again after that, or when you close the tab or log out\.$/;

/** The amr claim of the session this page holds, decoded from its access token. */
async function sessionAmr(page) {
  const token = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.access_token,
    localApi().storageKey,
  );
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).amr;
}

/** A check-in with a note, from the check-in screen. */
async function checkInWithNote(page, note) {
  await expect(page).toHaveURL(/\/check-in$/);
  await page.getByRole('radiogroup').getByRole('radio', { name: 'Good', exact: true }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Optional note').fill(note);
  await page.getByRole('button', { name: 'Next' }).click(); // the review (Dec 2026 Phase 3)
  await page.getByRole('button', { name: 'Save check-in' }).click();
  await expect(page.getByRole('heading', { name: 'Your check-in is saved' })).toBeVisible();
}

async function openJournalFromNav(page) {
  await page
    .getByRole('navigation', { name: 'Student' })
    .getByRole('link', { name: 'My Journal' })
    .click();
  await expect(page).toHaveURL(/\/journal$/);
}

/**
 * On the lock screen: asks for the journal's code, enters the real emailed code, and returns the
 * journal_unlock() response. Supabase Auth's amr times are whole seconds, and journal_unlock()
 * counts only a code entered in a later second than the request, so the test waits that second
 * (no person types a 6-digit code from an email any faster).
 */
async function unlockWithEmailedCode(page) {
  await clearInbox(EMAIL);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  const code = await latestCode(EMAIL);
  await page.waitForTimeout(1_100);
  await page.getByLabel('6-digit code').fill(code);
  const unlocked = page.waitForResponse(
    (r) => r.url().includes('/rest/v1/rpc/journal_unlock') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Open my journal' }).click();
  return unlocked;
}

test.describe('Phase 12 · journal (Dec 2026: its own code)', () => {
  test('right after a code log-in it counts down, then opens with its own emailed code; a closed or reloaded tab is locked', async ({
    page,
    context,
  }) => {
    // The page clock runs normally; it is installed only so the one-minute count can be skipped.
    await page.clock.install();
    const note = `Journal e2e note ${Date.now()}`;
    await studentLogin(page, EMAIL);
    await checkInWithNote(page, note);
    const loginAmr = await sessionAmr(page);
    console.log(`amr after the log-in code: ${JSON.stringify(loginAmr)}`);

    // Within the minute after the log-in code: locked, with the count, and no error
    await openJournalFromNav(page);
    await expect(page.getByRole('heading', { name: 'Your journal is locked' })).toBeVisible();
    await expect(page.getByText('Your journal asks for a code of its own')).toBeVisible();
    await expect(page.getByText(/stays open in this tab for 10 minutes\.$/)).toBeVisible();
    await expect(page.getByText(/^We can send one code a minute/)).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^Send me a code in \d+ seconds?$/ }),
    ).toBeDisabled();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByText(note)).toHaveCount(0);
    const locked = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(locked.violations).toEqual([]);

    // The minute passes; the journal's own code, from the inbox, opens it
    await page.clock.fastForward(60_000);
    await expect(page.getByRole('button', { name: 'Send me a code' })).toBeEnabled();
    const unlock = await unlockWithEmailedCode(page);
    const journalAmr = await sessionAmr(page);
    console.log(`amr after the journal code: ${JSON.stringify(journalAmr)}`);
    expect(unlock.status()).toBe(200);
    const body = await unlock.json();
    expect(body.key).toMatch(/^[0-9a-f]{64}$/);
    expect(Date.parse(body.unlocked_until)).toBeGreaterThan(Date.now());
    expect(journalAmr).toContainEqual({ method: 'otp', timestamp: expect.any(Number) });
    const codeAt = Math.max(
      ...journalAmr.filter((m) => m.method === 'otp').map((m) => m.timestamp),
    );
    const loginAt = Math.max(...loginAmr.filter((m) => m.method === 'otp').map((m) => m.timestamp));
    expect(codeAt).toBeGreaterThan(loginAt); // the newer code, not the log-in one, opened it
    await expect(page.getByRole('article').filter({ hasText: note })).toBeVisible();
    await expect(page.getByText(OPEN_TEXT)).toBeVisible();
    const open = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(open.violations).toEqual([]);

    // Another tab (same sign-in) has no key: locked
    const other = await context.newPage();
    await other.goto('/journal');
    await expect(other.getByRole('heading', { name: 'Your journal is locked' })).toBeVisible();
    await expect(other.getByText(note)).toHaveCount(0);
    await other.close();

    // Leaving the page and coming back in the same tab keeps it open...
    await page
      .getByRole('navigation', { name: 'Student' })
      .getByRole('link', { name: 'My Trends' })
      .click();
    await openJournalFromNav(page);
    await expect(page.getByRole('article').filter({ hasText: note })).toBeVisible();
    // ...a reload forgets the key...
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Your journal is locked' })).toBeVisible();
    await expect(page.getByText(note)).toHaveCount(0);
    // ...and so does closing the tab: a new tab after it is locked
    await page.close();
    const reopened = await context.newPage();
    await reopened.goto('/journal');
    await expect(reopened.getByRole('heading', { name: 'Your journal is locked' })).toBeVisible();
    await expect(reopened.getByText(note)).toHaveCount(0);
  });

  test('logging out calls journal_lock() before signing out, and the key stops working', async ({
    page,
  }) => {
    await page.clock.install(); // as above: only to skip the one-minute count
    await studentLogin(page, EMAIL);
    await expect(page).toHaveURL(/\/check-in$/);
    await openJournalFromNav(page);
    await expect(page.getByRole('heading', { name: 'Your journal is locked' })).toBeVisible();
    await page.clock.fastForward(60_000);
    const unlock = await unlockWithEmailedCode(page);
    expect(unlock.status()).toBe(200);
    const { key } = await unlock.json();
    await expect(page.getByText(OPEN_TEXT)).toBeVisible();

    // The key opens the journal from the API too, until log out
    const { api, session } = await passwordSession(EMAIL);
    const headers = {
      apikey: api.key,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    };
    const readWith = (k) =>
      fetch(`${api.url}/rest/v1/rpc/my_journal`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ p_key: k }),
      });
    expect((await readWith(key)).status).toBe(200);

    const order = [];
    page.on('request', (r) => {
      if (r.url().includes('/rest/v1/rpc/journal_lock')) order.push('journal_lock');
      if (r.url().includes('/auth/v1/logout')) order.push('logout');
    });
    const visited = [];
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
    });
    await page.getByRole('button', { name: 'Account' }).click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();
    // Decision 4 (2026-12-12): always the home page, with no detour through /login.
    await expect(
      page.getByRole('heading', { level: 1, name: 'A private place to check in with yourself.' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    expect(visited).not.toContain('/login');
    await expect.poll(() => order).toEqual(['journal_lock', 'logout']);
    const after = await readWith(key);
    expect(after.ok).toBe(false);
    expect((await after.json()).message).toBe('journal_locked');
  });

  test('a password session (no emailed code) cannot open it, until the journal code is entered', async ({
    page,
  }) => {
    const { api, session } = await passwordSession(EMAIL);
    const headers = {
      apikey: api.key,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    };
    const note = `Locked e2e note ${Date.now()}`;
    let res = await fetch(`${api.url}/rest/v1/checkins`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ student_id: session.user.id, mood: 5, note }),
    });
    expect(res.status).toBe(201);
    // The note column is closed to direct reads, even for its owner...
    res = await fetch(`${api.url}/rest/v1/checkins?select=note`, { headers });
    expect(res.ok).toBe(false);
    expect((await res.json()).code).toBe('42501');
    // ...my_journal() needs a key...
    const rpc = (name, body = {}) =>
      fetch(`${api.url}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
    res = await rpc('my_journal', { p_key: null });
    expect((await res.json()).message).toBe('journal_locked');
    // ...and a password session cannot get one: its amr claim has no emailed code
    expect((await rpc('journal_request_code')).ok).toBe(true);
    res = await rpc('journal_unlock');
    expect((await res.json()).message).toBe('journal_code_required');

    await page.goto('/');
    await page.evaluate(
      ([k, v]) => localStorage.setItem(k, v),
      [api.storageKey, JSON.stringify(session)],
    );
    await page.goto('/journal');
    await expect(page.getByRole('heading', { name: 'Your journal is locked' })).toBeVisible();
    await expect(page.getByText(note)).toHaveCount(0);
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);

    expect((await unlockWithEmailedCode(page)).status()).toBe(200);
    await expect(page.getByRole('article').filter({ hasText: note })).toBeVisible();
  });
});
