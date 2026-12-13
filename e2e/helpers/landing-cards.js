// Mobile pass (2026-12-13) · regression check for the "How HingaWeb works" cards on the landing page.
// iOS Safari 16.4 to 26 took each card's picture box width from its height and grew the card on
// every layout pass, far off the right edge of the screen. Playwright's own WebKit (27.2) no longer
// has that bug, so this file imports nothing from @playwright/test: the same check can be run by
// hand with an older playwright-core and its older WebKit build (see docs/questions.md, mobile pass).

/**
 * Lets the landing page settle, then measures it. The page must already be open at `width`.
 * "Settled": network idle (the caller's goto), fonts loaded, then the window is widened by 1 px and
 * put back twice, each followed by two frames, so the browser lays the page out several more
 * times. A correct layout does not change; the old bug made the cards wider on every pass.
 * @param {import('@playwright/test').Page} page
 * @param {number} width  the viewport width the page is open at
 * @returns {Promise<{ list: number, cards: number[], page: number, viewport: number }>}
 *   list: the card list's content width; cards: each card's width; page: the document's scroll
 *   width; viewport: the document's client width (all in CSS px)
 */
export async function measureLandingCards(page, width) {
  const height = page.viewportSize()?.height ?? 800;
  const frames = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await frames();
  for (let i = 0; i < 2; i += 1) {
    await page.setViewportSize({ width: width + 1, height });
    await frames();
    await page.setViewportSize({ width, height });
    await frames();
  }
  return page.evaluate(() => {
    const list = document.querySelector('#how ul');
    if (!list) throw new Error('The "How HingaWeb works" list (#how ul) is not on the page');
    const style = getComputedStyle(list);
    const content =
      list.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return {
      list: content,
      cards: [...list.children].map((card) => card.getBoundingClientRect().width),
      page: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    };
  });
}

/** Phone widths the check runs at: the smallest iPhone, a common one, and a large one. */
export const LANDING_CARD_WIDTHS = [320, 390, 430];
