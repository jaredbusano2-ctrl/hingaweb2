import { test, expect } from '@playwright/test';
import { studentLogin, clearInbox, latestCode } from '../helpers/auth.js';

// Phase 12 (1.3.2.6): students sign up and log in with a 6-digit code from their email (read here
// from the local Mailpit). There is no student password, so no password reset either.
test.describe('Phase 02 · student accounts', () => {
  test('a new student registers with an emailed code and lands on the walkthrough (Fig 8, D-01)', async ({
    page,
  }) => {
    const email = `e2e.${Date.now()}@example.test`;
    await page.goto('/register');
    await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
    await page.getByLabel('Full name').fill('Test Student');
    await page.getByLabel('School email address').fill(email);
    await page.getByLabel('Grade level').selectOption('11');
    await page.getByLabel('Section').fill('STEM-A');
    await page.getByLabel('Class adviser').fill('Ms. Test Adviser');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

    await page.getByLabel('6-digit code').fill(await latestCode(email));
    await page.getByRole('button', { name: 'Confirm my email' }).click();
    await expect(page).toHaveURL(/\/welcome$/);
  });

  test('routes each seed student by consent state', async ({ page }) => {
    await studentLogin(page, 'student.full@example.test');
    await expect(page).toHaveURL(/\/check-in$/);
    // Wait for the check-in screen itself (2026-12-24): the URL changes a moment before the student
    // layout replaces the sign-in screen, and a Menu tap in between opened the old header's menu.
    await expect(
      page.getByRole('heading', { level: 1, name: 'How have things been?' }),
    ).toBeVisible();
    const visited = [];
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
    });
    await page
      .getByRole('button', { name: 'Account' })
      .or(page.getByRole('button', { name: 'Menu' }))
      .first()
      .click();
    await page
      .getByRole('menuitem', { name: 'Log out' })
      .or(page.getByRole('button', { name: 'Log out' }))
      .first()
      .click();
    // Wait for log out to finish (journal_lock(), then the sign-out; Dec 2026 Phase 2). Opening /login
    // sooner would abandon it, and /login would send the still-signed-in student on. Decision 4: it
    // always ends on the home page, with no detour through /login.
    await expect(
      page.getByRole('heading', { level: 1, name: 'A private place to check in with yourself.' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    expect(visited).not.toContain('/login');
    await studentLogin(page, 'student.noparent@example.test');
    await expect(page).toHaveURL(/\/waiting-for-consent$/);
  });

  test('refuses staff on the student page', async ({ page }) => {
    await studentLogin(page, 'guidance.one@example.test');
    await expect(
      page.getByText('This is the student log in. Staff sign in through the staff portal.'),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('shows a plain message for a wrong code', async ({ page }) => {
    const email = 'student.full@example.test';
    await clearInbox(email);
    await page.goto('/login');
    await page.getByLabel('School email address').fill(email);
    await page.getByRole('button', { name: 'Send me a code' }).click();
    const real = await latestCode(email);
    await page.getByLabel('6-digit code').fill(real === '000000' ? '111111' : '000000');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(
      page.getByText(
        'That code is wrong or has expired. Check the newest email, or send a new code.',
      ),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('an address with no account gets the same next step, and no email', async ({ page }) => {
    const email = `nobody.${Date.now()}@example.test`;
    await page.goto('/login');
    await page.getByLabel('School email address').fill(email);
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(latestCode(email)).rejects.toThrow('No code email found');
  });

  test('the student password reset is gone', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('link', { name: /forgot/i })).toHaveCount(0);
    await page.goto('/forgot-password');
    await expect(page.getByLabel('School email address')).toHaveCount(0);
  });

  test('a signed-out visitor cannot open student screens', async ({ page }) => {
    await page.goto('/check-in');
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/journal');
    await expect(page).toHaveURL(/\/login$/);
  });
});
