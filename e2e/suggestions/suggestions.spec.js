import { execFileSync } from 'node:child_process';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { studentLogin } from '../helpers/auth.js';
import { answerCheckin } from '../helpers/checkin.js';

// ui-cbf-visible (user request 2026-10-13): the existing rank-resources order, made visible after a
// check-in, on /resources ("Top match"), and on the student home. Needs the local stack AND
// `npx supabase functions serve`. Run right after `npx supabase db reset`: it loads the demo
// records (scripts/demo-seed.js) for Hannah, Bea, and the published demo guides (the resource library,
// 24 December 2026; the expected orders come from npm run check:library and the stored rows). Adds rows, so it
// runs once (desktop project only).
test.describe.configure({ mode: 'serial' });
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'adds rows; runs once');
});
test.beforeAll(() => {
  try {
    execFileSync('node', ['scripts/demo-seed.js'], { stdio: 'pipe', encoding: 'utf8' });
  } catch (e) {
    if (!String(e.stderr).includes('already loaded')) throw e;
  }
});

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const NUMBERS = /\b0\.\d{2,}|\d+%|similarity|score|\bP[123]\b/i;

/** Answers the check-in (one question per screen; tapped labels by column) and saves. */
async function checkIn(page, answers) {
  await answerCheckin(page, answers);
  await page.getByRole('button', { name: 'Save check-in' }).click();
}

test.describe('ui-cbf-visible · suggested guides from the content-based ranking', () => {
  test('Hannah (school work 5, the rest low): after the help offer, "Deadlines and putting things off" comes first', async ({
    page,
  }) => {
    await studentLogin(page, 'demo.student07@example.test');
    await expect(page).toHaveURL(/\/check-in$/);
    // Stored c1..c4 = 5, 1, 1, 1 (C4 "Very much" is stored as 1).
    await checkIn(page, {
      mood: 'Okay',
      c1: 'Very much',
      c2: 'Not at all',
      c3: 'Not at all',
      c4: 'Very much',
      stress: 'Somewhat',
    });
    // An answer at 5 brings the help offer first; no suggestions behind it yet.
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Suggested for you' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Not now' }).click();
    await expect(page.getByRole('heading', { name: 'Your check-in is saved' })).toBeVisible();

    const section = page.getByRole('region', { name: 'Suggested for you' });
    const titles = section.getByRole('heading', { level: 3 });
    await expect(titles).toHaveCount(3);
    await expect(titles.first()).toHaveText('Deadlines and putting things off');
    await expect(titles.nth(1)).toHaveText('Asking a teacher for help');
    await expect(titles.nth(2)).toHaveText('Plan your study week');
    await expect(section.getByText('Picked to match the check-in you just did.')).toBeVisible();
    await expect(section.getByRole('link', { name: 'See all suggestions' })).toHaveAttribute(
      'href',
      '/resources',
    );
    await expect(page.locator('main')).not.toContainText(NUMBERS);
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });

  test('Bea (4, 4, 3, 3): "Exam stress: staying steady before tests" comes first after her check-in', async ({
    page,
  }) => {
    await studentLogin(page, 'demo.student01@example.test');
    await expect(page).toHaveURL(/\/check-in$/);
    // Stored c1..c4 = 4, 4, 3, 3 (C4 "Somewhat" is stored as 3). No answer at 5, no gray zone.
    await checkIn(page, {
      mood: 'Okay',
      c1: 'Quite a lot',
      c2: 'Quite a lot',
      c3: 'Somewhat',
      c4: 'Somewhat',
      stress: 'Somewhat',
    });
    await expect(page.getByRole('heading', { name: 'Your check-in is saved' })).toBeVisible();
    const titles = page
      .getByRole('region', { name: 'Suggested for you' })
      .getByRole('heading', { level: 3 });
    await expect(titles).toHaveCount(3);
    await expect(titles.first()).toHaveText('Exam stress: staying steady before tests');
    await expect(page.locator('main')).not.toContainText(NUMBERS);
  });

  test('/resources marks the top 3 as "Top match" on All only, with the order line', async ({
    page,
  }) => {
    await studentLogin(page, 'demo.student01@example.test');
    await expect(page).toHaveURL(/\/check-in$/);
    await page.goto('/resources');
    await expect(page.getByText('The first guides match your latest check-in best.')).toBeVisible();
    // The ranked guides, named by the page title (the hotline list sits above them since Dec 2026).
    const items = page.getByRole('list', { name: 'Suggested for you' }).getByRole('listitem');
    await expect(items.first().getByRole('heading')).toHaveText(
      'Exam stress: staying steady before tests',
    );
    for (let i = 0; i < 3; i += 1) await expect(items.nth(i)).toContainText('Top match');
    await expect(items.nth(3)).not.toContainText('Top match');
    await expect(page.getByText('Top match')).toHaveCount(3);
    await expect(page.locator('main')).not.toContainText(NUMBERS);
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
    await page.getByRole('radio', { name: 'Home and family' }).click();
    await expect(page.getByText('Top match')).toHaveCount(0);
    await expect(items.first().getByRole('heading')).toHaveText(
      'When money worries are on your mind',
    );
  });

  test('the student home shows the top 2 guides', async ({ page }) => {
    await studentLogin(page, 'demo.student01@example.test');
    await expect(page).toHaveURL(/\/check-in$/);
    await page.goto('/');
    const section = page.getByRole('region', { name: 'Suggested for you' });
    const titles = section.getByRole('heading', { level: 3 });
    await expect(titles).toHaveCount(2);
    await expect(titles.first()).toHaveText('Exam stress: staying steady before tests');
    await expect(section.getByText('Picked to match your latest check-in.')).toBeVisible();
    await expect(section).not.toContainText(NUMBERS);
    // Decision 2 (2026-12-12): the hotlines appear once, at the top, above the guides. The two
    // hotlines of src/content/directory.js give two Call links.
    const help = page.getByRole('complementary', { name: 'If you need help right now' });
    expect((await help.boundingBox()).y).toBeLessThan((await section.boundingBox()).y);
    await expect(page.locator('main').getByRole('link', { name: /^Call / })).toHaveCount(2);
    await expect(page.getByRole('complementary', { name: 'Need help right now?' })).toHaveCount(0);
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });

  test('a safety tick still goes straight to /crisis, with no suggestions', async ({ page }) => {
    await studentLogin(page, 'demo.student07@example.test');
    await expect(page).toHaveURL(/\/check-in$/);
    const ranked = [];
    page.on('request', (r) => {
      if (r.url().includes('/functions/v1/rank-resources')) ranked.push(r.url());
    });
    // click, not check: the page leaves for /crisis at once, so the tick cannot be confirmed here.
    await page
      .getByRole('region', { name: 'Please tell us if any of these apply' })
      .getByRole('checkbox')
      .first()
      .click();
    await expect(page).toHaveURL(/\/crisis$/);
    await expect(page.getByRole('heading', { name: 'Help is available right now' })).toBeVisible();
    await expect(page.getByText('Suggested for you')).toHaveCount(0);
    expect(ranked).toEqual([]);
  });
});
