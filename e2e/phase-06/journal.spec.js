import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { studentLogin, clearInbox, latestCode, passwordSession } from '../helpers/auth.js';

// Phase 12 · the journal (1.3.2.6). Check-in notes are read back only through my_journal(), within
// 10 minutes of an emailed code. Adds check-ins for student.full, so it runs once (desktop only).
test.describe.configure({ mode: 'serial' });
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'adds rows; runs once');
});

const EMAIL = 'student.full@example.test';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.describe('Phase 12 · journal', () => {
  test('a note from a check-in shows in the journal right after a code log-in', async ({
    page,
  }) => {
    const note = `Journal e2e note ${Date.now()}`;
    await studentLogin(page, EMAIL);
    await expect(page).toHaveURL(/\/check-in$/);
    await page.getByRole('radiogroup').getByRole('radio', { name: 'Good', exact: true }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByLabel('Optional note').fill(note);
    await page.getByRole('button', { name: 'Save check-in' }).click();
    await expect(page.getByRole('heading', { name: 'Your check-in is saved' })).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Student' })
      .getByRole('link', { name: 'My Journal' })
      .click();
    await expect(page).toHaveURL(/\/journal$/);
    await expect(page.getByRole('heading', { level: 1, name: 'My journal' })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: note })).toBeVisible();
    await expect(
      page.getByText(/^Open until .*After that, it asks for a new code\.$/),
    ).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });

  test('without a fresh code the note cannot be read, until a new code is entered', async ({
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
    // ...and the journal needs an emailed code, which a password session does not have
    res = await fetch(`${api.url}/rest/v1/rpc/my_journal`, { method: 'POST', headers, body: '{}' });
    expect((await res.json()).message).toBe('fresh_code_required');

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

    await clearInbox(EMAIL);
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByLabel('6-digit code').fill(await latestCode(EMAIL));
    await page.getByRole('button', { name: 'Open my journal' }).click();
    await expect(page.getByRole('article').filter({ hasText: note })).toBeVisible();
  });
});
