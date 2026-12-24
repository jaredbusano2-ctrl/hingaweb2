// The landing-card check (e2e/helpers/landing-cards.js) on the iOS 26 engine (user decision
// 2026-12-24). Playwright's own WebKit (27.2) no longer has the iOS 16.4 to 26 bug that made the
// "How HingaWeb works" cards grow off the screen, so this test launches the WebKit 26.4 build of
// playwright-core 1.60, a dev dependency installed under the name `playwright-core-ios26`. It is
// used here only, and never by the app.
//
// The browser is a one-time download (about 160 MB unpacked):
//   node node_modules/playwright-core-ios26/cli.js install webkit
// Without it the test is skipped and says so. It launches its own browser, so it runs once, in
// the desktop project. Read only (signed out, nothing saved).
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test, expect } from '@playwright/test';
import { LANDING_CARD_WIDTHS, measureLandingCards } from '../helpers/landing-cards.js';

const require = createRequire(import.meta.url);
const { webkit } = require('playwright-core-ios26');

test.describe('landing cards on the iOS 26 engine (WebKit 26.4)', () => {
  test.beforeEach(() => {
    test.skip(test.info().project.name !== 'desktop', 'launches its own browser; runs once');
    test.skip(
      !existsSync(webkit.executablePath()),
      'WebKit 26.4 is not installed: node node_modules/playwright-core-ios26/cli.js install webkit',
    );
  });

  for (const width of LANDING_CARD_WIDTHS) {
    test(`cards are as wide as their list at ${width} px`, async ({ baseURL }) => {
      const browser = await webkit.launch();
      try {
        expect(browser.version()).toMatch(/^26\.4/);
        const context = await browser.newContext({
          viewport: { width, height: 800 },
          isMobile: true,
          hasTouch: true,
          serviceWorkers: 'block',
        });
        const page = await context.newPage();
        await page.goto(new URL('/', baseURL).href, { waitUntil: 'networkidle' });
        const m = await measureLandingCards(page, width);
        expect(m.cards).toHaveLength(3);
        for (const card of m.cards) expect(Math.abs(card - m.list)).toBeLessThan(0.5);
        expect(m.page).toBeLessThanOrEqual(m.viewport);
      } finally {
        await browser.close();
      }
    });
  }
});
