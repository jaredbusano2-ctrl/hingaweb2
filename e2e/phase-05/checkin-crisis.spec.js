import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { studentLogin } from '../helpers/auth.js';
import { OKAY_ANSWERS, answerCheckin } from '../helpers/checkin.js';

// Needs the local stack AND the Edge Functions: run `npx supabase functions serve` in a second
// terminal first. These tests add check-ins and crisis events for student.full, so they run once
// (desktop project only).
test.describe.configure({ mode: 'serial' });
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'adds rows; runs once');
});

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// Phase 13 v1-draft crisis items (supabase/seed.sql), shown on every step of the check-in.
const SELF_HARM = 'I am thinking about hurting myself or ending my life.';
const HARM_OTHERS = 'I am thinking about hurting someone else.';

test.describe('Phase 05 · check-in, prompt, crisis (Figs 11, 15, 18)', () => {
  test('check-in page is accessible and shows the explicit crisis items', async ({ page }) => {
    await studentLogin(page, 'student.full@example.test');
    await expect(page).toHaveURL(/\/check-in$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'How have things been?' }),
    ).toBeVisible();
    await expect(page.getByLabel(SELF_HARM)).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });

  test('a calm check-in saves with no prompt', async ({ page }) => {
    await studentLogin(page, 'student.full@example.test');
    await answerCheckin(page, OKAY_ANSWERS);
    const saved = page.waitForResponse(
      (r) => r.url().includes('/rest/v1/checkins') && r.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Save check-in' }).click();
    expect((await saved).status()).toBe(201);
    await expect(page.getByRole('heading', { name: 'Your check-in is saved' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('doing well (Good or Very good) goes straight to the note and saves mood only (Phase 13)', async ({
    page,
  }) => {
    await studentLogin(page, 'student.full@example.test');
    await expect(page.getByRole('list', { name: 'Check-in steps' })).toContainText('Concerns');
    await page.getByRole('radiogroup').getByRole('radio', { name: 'Good', exact: true }).click();
    // The path shortens at once: Feeling, then Note.
    const steps = page.getByRole('list', { name: 'Check-in steps' });
    await expect(steps).not.toContainText('Concerns');
    await expect(steps).not.toContainText('Safety');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'Glad you are doing well.' })).toBeVisible();
    await expect(page.getByLabel(SELF_HARM)).toBeVisible(); // safety items stay on every step
    await page.getByRole('button', { name: 'Next' }).click(); // the review (Dec 2026 Phase 3)
    await expect(steps).toContainText('Review');
    await expect(page.getByRole('button', { name: 'Edit question 1' })).toBeVisible();
    let evaluated = false;
    page.on('request', (r) => {
      if (r.url().includes('/functions/v1/evaluate-checkin')) evaluated = true;
    });
    const saved = page.waitForRequest(
      (r) => r.url().includes('/rest/v1/checkins') && r.method() === 'POST',
    );
    await page.getByRole('button', { name: 'Save check-in' }).click();
    const sent = (await saved).postDataJSON();
    expect(Object.keys(sent).sort()).toEqual(['mood', 'note', 'student_id']);
    expect(sent.mood).toBe(4);
    await expect(page.getByRole('heading', { name: 'Your check-in is saved' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Guides to keep handy' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(evaluated).toBe(false);
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });

  test('a "Very much" answer asks; Not now records a private dismissal', async ({ page }) => {
    await studentLogin(page, 'student.full@example.test');
    await answerCheckin(page, {
      mood: 'Low',
      c1: 'Very much',
      c2: 'Not at all',
      c3: 'Not at all',
      c4: 'Somewhat',
      stress: 'Quite a lot',
    });
    const evaluated = page.waitForResponse((r) =>
      r.url().includes('/functions/v1/evaluate-checkin'),
    );
    await page.getByRole('button', { name: 'Save check-in' }).click();
    const body = await (await evaluated).json();
    expect(body).toEqual({ prompt: 'max_sev' }); // nothing but the prompt type
    const dialog = page.getByRole('dialog', {
      name: 'Would you like to send this to the guidance office?',
    });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
    const dismissed = page.waitForResponse(
      (r) => r.url().includes('/rest/v1/prompt_events') && r.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Not now' }).click();
    expect((await dismissed).status()).toBe(201);
    await expect(page.getByRole('heading', { name: 'Your check-in is saved' })).toBeVisible();
  });

  test('Continue opens the request screen', async ({ page }) => {
    await studentLogin(page, 'student.full@example.test');
    await answerCheckin(page, {
      mood: 'Okay',
      c1: 'Not at all',
      c2: 'Very much',
      c3: 'Not at all',
      c4: 'Somewhat',
      stress: 'Somewhat',
    });
    await page.getByRole('button', { name: 'Save check-in' }).click();
    await page.getByRole('button', { name: 'Continue to send a request' }).click();
    await expect(page).toHaveURL(/\/request$/);
  });

  test('a crisis item shows help at once and records the event', async ({ page }) => {
    await studentLogin(page, 'student.full@example.test');
    await expect(page.getByLabel(SELF_HARM)).toBeVisible();
    const raised = page.waitForResponse(
      (r) => r.url().includes('/rest/v1/crisis_events') && r.request().method() === 'POST',
    );
    await page.getByLabel(SELF_HARM).click();
    await expect(page).toHaveURL(/\/crisis$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Help is available right now' }),
    ).toBeVisible();
    expect((await raised).status()).toBe(201);
    await expect(page.getByText('The guidance office has been told.')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
    await page.getByRole('link', { name: 'Back to my check-in' }).click();
    await expect(page.getByLabel(SELF_HARM)).toBeChecked();
  });

  test('the review before Save lists every answer with Edit, and a crisis item there opens help at once (Dec 2026 Phase 3)', async ({
    page,
  }) => {
    await studentLogin(page, 'student.full@example.test');
    await answerCheckin(page, OKAY_ANSWERS);
    const review = page.getByRole('heading', { name: 'Check your answers before you save' });
    await expect(review).toBeVisible();
    for (let n = 1; n <= 6; n += 1)
      await expect(page.getByRole('button', { name: `Edit question ${n}` })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit your note' })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);

    // Edit opens the question; "Back to review" returns with the new answer.
    await page.getByRole('button', { name: 'Edit question 2' }).click();
    await page
      .getByRole('radiogroup')
      .getByRole('radio', { name: 'A little', exact: true })
      .click();
    await page.getByRole('button', { name: 'Back to review' }).click();
    await expect(review).toBeVisible();
    await expect(page.getByRole('definition').nth(1)).toContainText('A little');

    // The safety items are on the review too: ticking one opens help at once.
    const raised = page.waitForResponse(
      (r) => r.url().includes('/rest/v1/crisis_events') && r.request().method() === 'POST',
    );
    await page.getByLabel(SELF_HARM).click();
    await expect(page).toHaveURL(/\/crisis$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Help is available right now' }),
    ).toBeVisible();
    expect((await raised).status()).toBe(201);
    await page.getByRole('link', { name: 'Back to my check-in' }).click();
    await expect(review).toBeVisible(); // back on the review, answers kept
    await expect(page.getByLabel(SELF_HARM)).toBeChecked();
    await expect(page.getByRole('button', { name: 'Save check-in' })).toBeEnabled();
  });

  test('offline: hotlines still show and the event is sent when the network returns', async ({
    page,
    context,
  }) => {
    await studentLogin(page, 'student.full@example.test');
    await expect(page.getByLabel(HARM_OTHERS)).toBeVisible();
    await context.setOffline(true);
    await page.getByLabel(HARM_OTHERS).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Help is available right now' }),
    ).toBeVisible();
    await expect(page.getByText(/You're offline\. We will tell the guidance office/)).toBeVisible();
    const raised = page.waitForResponse(
      (r) => r.url().includes('/rest/v1/crisis_events') && r.request().method() === 'POST',
    );
    await context.setOffline(false);
    expect((await raised).status()).toBe(201);
    await expect(page.getByText('The guidance office has been told.')).toBeVisible();
  });
});
