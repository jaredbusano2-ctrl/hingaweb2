import { test, expect } from '@playwright/test';
import { totp } from '../../scripts/totp.js';
import { answerCheckin } from '../helpers/checkin.js';
import { clearInbox, latestCode } from '../helpers/auth.js';

// Phase 10 · 2.1.6.1.1: core views reach first contentful paint within 3 s and become usable within
// 5 s on 1 Mbps down / 0.5 Mbps up / 400 ms round trip; median of five runs per view.
// Runs ONLY against a deployed site (Vercel compresses files; `vite preview` does not), e.g.:
//   PERF_BASE_URL=https://<preview>.vercel.app \
//   PERF_STUDENT_EMAIL=... \
//   PERF_STAFF_EMAIL=... PERF_STAFF_PASSWORD=... PERF_STAFF_TOTP_SECRET=... \
//   npx playwright test e2e/phase-10/performance.spec.js --project=desktop --headed
// Phase 12: students sign in with an emailed code, so type the code from the test account's inbox
// when the code screen shows (the test waits up to 2 minutes). Against the LOCAL stack only,
// PERF_LOCAL_CODES=1 reads the code from the local Mailpit instead (e2e/helpers/auth.js).
// Use TEST accounts on a preview deployment, never a real student's account.
const BASE = process.env.PERF_BASE_URL;
const LOCAL_CODES = process.env.PERF_LOCAL_CODES === '1';
test.skip(!BASE, 'set PERF_BASE_URL to a deployed preview to run the performance check');
// Each test signs in on its own, so a view that misses its target does not stop the others from
// being measured (Dec 2026 decision 5: one run reports every view).
test.describe.configure({ timeout: 180_000 });
test.use({ serviceWorkers: 'block' }); // measure a first visit, not the offline cache

const PROFILE = {
  offline: false,
  latency: 400,
  downloadThroughput: 125_000,
  uploadThroughput: 62_500,
};
const RUNS = 5;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** ready(page, start): resolves when the view is usable; `start` is when the visit began. */
async function measure(context, path, ready) {
  const fcps = [];
  const usable = [];
  for (let i = 0; i < RUNS; i += 1) {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', PROFILE);
    const start = Date.now();
    await page.goto(new URL(path, BASE).href, { waitUntil: 'commit' });
    await ready(page, start);
    usable.push(Date.now() - start);
    fcps.push(
      await page.evaluate(
        () => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? Infinity,
      ),
    );
    await page.close();
  }
  return { fcp: median(fcps), usable: median(usable), fcps, usables: usable };
}

function report(name, r) {
  console.log(`${name}: FCP median ${Math.round(r.fcp)} ms, usable median ${r.usable} ms`, r);
  // Soft: a view over its target fails the test, but the next view is still measured.
  expect.soft(r.fcp, `${name}: first contentful paint`).toBeLessThanOrEqual(3000);
  expect.soft(r.usable, `${name}: usable`).toBeLessThanOrEqual(5000);
}

test('Where to get help (public)', async ({ context }) => {
  report(
    'help',
    await measure(context, '/help', (p) => p.getByRole('heading', { level: 1 }).waitFor()),
  );
});

test('Check-in and resource list (student)', async ({ context, page }) => {
  test.skip(!process.env.PERF_STUDENT_EMAIL, 'set PERF_STUDENT_EMAIL and run --headed');
  const email = process.env.PERF_STUDENT_EMAIL;
  if (LOCAL_CODES) await clearInbox(email);
  await page.goto(new URL('/login', BASE).href);
  await page.getByLabel('School email address').fill(email);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  if (LOCAL_CODES) {
    await page.getByLabel('6-digit code').fill(await latestCode(email));
    await page.getByRole('button', { name: 'Log in' }).click();
  }
  await page.waitForURL(/\/check-in$/, { timeout: 120_000 }); // the emailed code is typed by hand
  // Dec 2026 decision 5: Save is on the review step only (Phase 3), so the check-in counts as usable
  // when the review step's "Save check-in" shows, after each question is answered as a student
  // would (nothing is saved). The time to the first question is logged too.
  const firstQuestion = [];
  const checkin = await measure(context, '/check-in', async (p, start) => {
    await p.getByRole('radiogroup').first().waitFor();
    firstQuestion.push(Date.now() - start);
    await answerCheckin(p);
    await p.getByRole('button', { name: 'Save check-in' }).waitFor();
  });
  console.log(`check-in: first question median ${median(firstQuestion)} ms`, firstQuestion);
  report('check-in', checkin);
  report(
    'resources',
    await measure(context, '/resources', (p) =>
      p.getByRole('heading', { level: 1, name: 'Suggested for you' }).waitFor(),
    ),
  );
});

test('Guidance request list (staff)', async ({ context, page }) => {
  test.skip(
    !process.env.PERF_STAFF_EMAIL,
    'set PERF_STAFF_EMAIL, PERF_STAFF_PASSWORD, PERF_STAFF_TOTP_SECRET',
  );
  await page.goto(new URL('/staff/login', BASE).href);
  await page.getByLabel('Work email address').fill(process.env.PERF_STAFF_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(process.env.PERF_STAFF_PASSWORD);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page
    .getByLabel('Security verification code')
    .fill(totp(process.env.PERF_STAFF_TOTP_SECRET));
  await page.getByRole('button', { name: 'Verify' }).click();
  await page.waitForURL(/\/staff\/queue$/);
  report(
    'queue',
    await measure(context, '/staff/queue', (p) =>
      p.getByRole('heading', { level: 1, name: 'Support requests' }).waitFor(),
    ),
  );
});
