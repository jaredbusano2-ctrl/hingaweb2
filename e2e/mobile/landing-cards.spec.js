// Mobile pass (2026-12-13) · the bug a student saw on an iPhone: on iOS Safari 16.4 to 26 the "How
// HingaWeb works" cards grew on every layout pass, far wider than the screen. After the page
// settles, each card must be exactly as wide as its list at 320, 390 and 430 px, and the page must
// not scroll sideways. Read-only (signed out, nothing saved), so it runs on every project.
// Playwright's WebKit is 27.2, which no longer has the bug; the same check (e2e/helpers/
// landing-cards.js) was also run by hand on the iOS 26 engine: it failed before the fix and passes
// after it. Since 2026-12-24 it runs there in landing-cards-ios26.spec.js.
import { test, expect } from '@playwright/test';
import { LANDING_CARD_WIDTHS, measureLandingCards } from '../helpers/landing-cards.js';

for (const width of LANDING_CARD_WIDTHS) {
  test(`landing cards are as wide as their list at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    const m = await measureLandingCards(page, width);
    expect(m.cards).toHaveLength(3);
    for (const card of m.cards) expect(Math.abs(card - m.list)).toBeLessThan(0.5);
    expect(m.page).toBeLessThanOrEqual(m.viewport);
  });
}
