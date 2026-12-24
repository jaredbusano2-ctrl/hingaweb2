import { test, expect } from '@playwright/test';
import { studentLogin } from '../helpers/auth.js';

// "My Requests" in the student menu (user decision 2026-12-18). Read only (nothing saved), so it
// runs on every project, the WebKit iPhones included. The file name sorts after request.spec.js,
// so in a phase 07 run the desktop project has already sent requests for student.full; run alone on
// a fresh database, the page shows its "no request yet" line instead, and the checks still hold.
// What the page may show is only what my_support_requests() returns: id, date, stage and two dates.

const ROW_KEYS = ['closed_at', 'created_at', 'id', 'seen_at', 'stage'];
// Words the page must never show: the priority band and its score, the office tag, the office's own
// status words, and staff notes or the student's note.
const STAFF_ONLY =
  /\bP[123]\b|for review|priority|\bband\b|score|\btag\b|\bgreen\b|\byellow\b|\bred\b|pending|reviewed|referred|resolved|staff note|E2E note/i;

test.describe('My Requests (student menu)', () => {
  test('opens from the student menu and shows only the request progress', async ({ page }) => {
    await studentLogin(page, 'student.full@example.test');
    await expect(page).toHaveURL(/\/check-in$/);
    // The check-in screen itself, not only its URL: the student layout (and its Menu) replaces the
    // sign-in screen a moment after the URL changes.
    await expect(
      page.getByRole('heading', { level: 1, name: 'How have things been?' }),
    ).toBeVisible();

    const rpc = page.waitForResponse((r) => r.url().includes('/rpc/my_support_requests'));
    const menu = page.getByRole('button', { name: 'Menu' });
    if (await menu.isVisible()) await menu.click(); // phones and tablets: the Menu sheet
    await page
      .getByRole('navigation', { name: 'Student' })
      .getByRole('link', { name: 'My Requests' })
      .click();
    await expect(page).toHaveURL(/\/my-requests$/);
    await expect(page.getByRole('heading', { level: 1, name: 'My Requests' })).toBeVisible();
    await expect(page).toHaveTitle(/My Requests/);

    const rows = await (await rpc).json();
    expect(Array.isArray(rows)).toBe(true);
    for (const row of rows) expect(Object.keys(row).sort()).toEqual(ROW_KEYS);

    if (rows.length === 0) {
      await expect(page.getByText("You haven't sent a request yet.")).toBeVisible();
    } else {
      await expect(page.getByRole('list', { name: /^Progress of Ref / })).toHaveCount(
        rows.length,
      );
      await expect(page.getByText("You haven't sent a request yet.")).toHaveCount(0);
    }
    const text = await page.getByRole('main').innerText();
    expect(text).not.toMatch(STAFF_ONLY);
    // No sideways scroll at any project's width.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
