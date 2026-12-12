import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { staffLogin, studentLogin } from '../helpers/auth.js';
import { answerCheckin } from '../helpers/checkin.js';

// Needs the local stack, `npx supabase functions serve`, and `node scripts/dev-enrol-totp.js`.
// Run right after `npx supabase db reset`. Adds rows, so it runs once (desktop project only).
test.describe.configure({ mode: 'serial' });
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'adds rows; runs once');
});

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const NOTE = 'Phase 08 E2E note. Please ignore.';
// Phase 13 v1-draft crisis item (supabase/seed.sql).
const SELF_HARM = 'I am thinking about hurting myself or ending my life.';

test.describe('Phase 08 · guidance dashboard (Figs 21, 23, 24, 25, 26)', () => {
  test('setup: a student sends a request after a check-in', async ({ page }) => {
    await studentLogin(page, 'student.full@example.test');
    await answerCheckin(page, {
      mood: 'Low',
      c1: 'Very much',
      c2: 'Very much',
      c3: 'Not at all',
      c4: 'Not at all',
      stress: 'Quite a lot',
    });
    await page.getByRole('button', { name: 'Save check-in' }).click();
    await page.getByRole('button', { name: 'Continue to send a request' }).click();
    await page.getByLabel('What is this mostly about?').selectOption('academic');
    await page.getByLabel(/Is there anything you want them to know/).fill(NOTE);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page.getByRole('heading', { name: 'Your request was sent' })).toBeVisible();
  });

  test('the queue lists the request without the note', async ({ page }) => {
    await staffLogin(page, 'guidance.one@example.test');
    await expect(page).toHaveURL(/\/staff\/queue$/);
    const row = page.getByRole('row', { name: /Ana Reyes/ });
    await expect(row).toBeVisible();
    await expect(row.getByText('P1')).toBeVisible(); // stored (5, 5, 1, 5): S = 4.5272 -> P1
    await expect(row.getByText('School work')).toBeVisible();
    await expect(page.getByText(NOTE)).toHaveCount(0);
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });

  test('opening shows the note, records the access, and status changes are saved', async ({
    page,
  }) => {
    await staffLogin(page, 'guidance.one@example.test');
    const opened = page.waitForResponse((r) =>
      r.url().includes('/rest/v1/rpc/open_support_request'),
    );
    await page
      .getByRole('row', { name: /Ana Reyes/ })
      .getByRole('link', { name: 'Open the request from Ana Reyes' })
      .click();
    expect((await opened).status()).toBe(200);
    await expect(page.getByText(NOTE)).toBeVisible();
    await expect(page.getByText(/Your access to this request was recorded at/)).toBeVisible();
    await expect(
      page.getByRole('table', { name: 'Ratings and weights used for this request' }),
    ).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
    await page.getByRole('radio', { name: 'Reviewed' }).click();
    await expect(page.getByText('Status saved.')).toBeVisible();
    // Dec 2026 Phase 5: the timeline shows the change at once (what, who, when), never the note.
    const timeline = page.getByRole('region', { name: 'Timeline' });
    const latest = timeline.getByRole('listitem').last();
    await expect(latest).toContainText('Status set to Reviewed');
    await expect(latest).toContainText('Guidance Associate (dev)');
    await expect(timeline.getByText('Opened the request').first()).toBeVisible();
    await expect(timeline).not.toContainText(NOTE);
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Reviewed' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  // User request 2026-10-11 ("My requests"): once guidance has opened it, the student sees it as seen.
  test('the student now sees the request as seen by the guidance office', async ({ page }) => {
    await studentLogin(page, 'student.full@example.test');
    await expect(page).toHaveURL(/\/check-in$/);
    const card = page.getByRole('region', { name: 'My requests to the guidance office' });
    const progress = card.getByRole('list', { name: /^Progress of Ref [0-9a-f]{8}$/ });
    await expect(progress).toHaveCount(1);
    await expect(progress.locator('[aria-current="step"]')).toContainText(
      'Seen by the guidance office',
    );
    await expect(card).toContainText(/The guidance office opened your request on/);
    await expect(card).not.toContainText(/reviewed|referred|pending|Phase 08 E2E note/i);
  });

  // Phase 14: contact attempts (1.3.2.5, 2.1.3.14) and the referral target (Phase 11 decision 2).
  test('three contact attempts are recorded one at a time, then the button stops', async ({
    page,
  }) => {
    await staffLogin(page, 'guidance.one@example.test');
    await page
      .getByRole('row', { name: /Ana Reyes/ })
      .getByRole('link', { name: /Open the request/ })
      .click();
    await expect(page.getByText('Contact attempts: 0 of 3')).toBeVisible();
    const record = page.getByRole('button', { name: 'Record a contact attempt' });
    for (const n of [1, 2, 3]) {
      const saved = page.waitForResponse((r) =>
        r.url().includes('/rest/v1/rpc/record_contact_attempt'),
      );
      await record.click();
      expect((await saved).status()).toBe(200);
      await expect(page.getByText(`Contact attempts: ${n} of 3`)).toBeVisible();
    }
    await expect(
      page.getByText(
        "All 3 attempts are recorded. The student now sees that the office's door is open to them.",
      ),
    ).toBeVisible();
    await expect(record).toBeDisabled();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
    await page.getByRole('link', { name: 'Back to queue' }).click();
    await expect(
      page.getByRole('row', { name: /Ana Reyes/ }).getByRole('cell', { name: '3 of 3' }),
    ).toBeVisible();
  });

  test('after three attempts the student sees that the door is open', async ({ page }) => {
    await studentLogin(page, 'student.full@example.test');
    const card = page.getByRole('region', { name: 'My requests to the guidance office' });
    await expect(card).toContainText(
      'The guidance office has tried to reach you about this request. Their door is open',
    );
    await expect(card).not.toContainText(/attempt|of 3/i);
  });

  test('Referred asks where to; the target is saved and shown', async ({ page }) => {
    await staffLogin(page, 'guidance.one@example.test');
    await page
      .getByRole('row', { name: /Ana Reyes/ })
      .getByRole('link', { name: /Open the request/ })
      .click();
    await page.getByRole('radio', { name: 'Referred' }).click();
    await page.getByLabel('Referred to').selectOption('ipbm');
    await page.getByRole('button', { name: 'Mark as referred' }).click();
    await expect(page.getByText('Referral saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Referred' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(
      page.getByText('Referred to: IPBM (Institute of Psychiatric and Behavioral Medicine)'),
    ).toBeVisible();
    // Dec 2026 Phase 5: the referral target is in the timeline (new_value), with who did it.
    const referral = page
      .getByRole('region', { name: 'Timeline' })
      .getByRole('listitem')
      .filter({ hasText: 'Referred to IPBM (Institute of Psychiatric and Behavioral Medicine)' });
    await expect(referral).toHaveCount(1);
    await expect(referral).toContainText('Guidance Associate (dev)');
  });

  test('assigning an office tag starts with nothing selected', async ({ page }) => {
    await staffLogin(page, 'guidance.one@example.test');
    await page
      .getByRole('row', { name: /Ana Reyes/ })
      .getByRole('link', { name: /Open the request/ })
      .click();
    await page.getByRole('link', { name: 'Assign office tag' }).click();
    const radios = page.getByRole('radio');
    await expect(radios).toHaveCount(3);
    for (let i = 0; i < 3; i += 1) await expect(radios.nth(i)).not.toBeChecked();
    await expect(page.getByRole('button', { name: 'Save tag' })).toBeDisabled();
    await radios.nth(1).check();
    await page.getByRole('button', { name: 'Save tag' }).click();
    await expect(page.getByText('Office tag saved.')).toBeVisible();
  });

  test('a crisis tick reaches an open dashboard at once, then is acknowledged and resolved', async ({
    page,
    browser,
  }) => {
    await staffLogin(page, 'guidance.one@example.test');
    await expect(page).toHaveURL(/\/staff\/queue$/);
    await page.waitForTimeout(1500); // let the Realtime subscription join

    const studentContext = await browser.newContext();
    const student = await studentContext.newPage();
    await studentLogin(student, 'student.full@example.test');
    await student.getByLabel(SELF_HARM).click();
    await expect(student.getByText('The guidance office has been told.')).toBeVisible();
    await studentContext.close();

    await expect(page.getByText('A new crisis event was raised.')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/crisis events? needs? attention/)).toBeVisible();
    await page.getByRole('link', { name: 'Open crisis channel' }).first().click();
    const card = page.getByRole('article').filter({ hasText: 'Ana Reyes' }).first();
    await expect(card.getByText(SELF_HARM)).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
    await card.getByRole('button', { name: 'Acknowledge' }).click();
    await expect(card.getByText(/Acknowledged by/)).toBeVisible();
    await card.getByRole('button', { name: 'Mark resolved' }).click();
    await expect(
      page.getByRole('table', { name: 'Crisis events resolved in the last 7 days' }),
    ).toContainText('Ana Reyes');
  });

  test('the partner directory has no note form', async ({ page }) => {
    await staffLogin(page, 'guidance.one@example.test');
    await page.getByRole('link', { name: 'Referrals' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Partner directory' })).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
  });
});
