// Deployment step D5: the staging smoke test and the signed-in performance views, in one browser
// run that a person watches. Run it from the repo root, in your own terminal:
//
//   node scripts/staging-smoke.js https://hingaweb-staging.vercel.app
//
// A browser window opens. You type every email address, password and code into it yourself; the
// script never reads or prints them. It does everything else and saves a report (no addresses, no
// codes, no names) in test-results/.
//
// It WRITES to the staging database, as the test student and the demo guidance account would: one
// calm check-in, one journal unlock, one crisis event (raised by the test student, then
// acknowledged and resolved by guidance). So it refuses every site except hingaweb-staging and the
// local stack. Use only a test student whose inbox you control, never a real student's account.
//
// Local rehearsal: `--local-codes` with a localhost address reads the codes from the local Mailpit,
// the seed password and .dev-totp.json, and signs in as the seeded accounts.
//
// The performance part uses the profile, the five visits and the "usable" conditions of
// e2e/phase-10/performance.spec.js (2.1.6.1.1).
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.js';

const BASE = (process.argv[2] ?? '').replace(/\/$/, '');
const LOCAL = process.argv.includes('--local-codes');
const STAGING = /^https:\/\/hingaweb-staging(-[a-z0-9]+-deraj2)?\.vercel\.app$/;
const LOCALHOST = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
if (LOCAL ? !LOCALHOST.test(BASE) : !STAGING.test(BASE)) {
  console.error(
    'staging-smoke: give the staging address (https://hingaweb-staging.vercel.app or one of its ' +
      'deployment addresses), or a localhost address with --local-codes. It writes test rows, so ' +
      'it never runs against any other site.',
  );
  process.exit(1);
}

const REPORT_DIR = join(ROOT, 'test-results');
const REPORT = join(REPORT_DIR, `staging-smoke-${new Date().toISOString().slice(0, 10)}.json`);
const WAIT_FOR_PERSON = 5 * 60_000; // time to open the inbox or the authenticator app

// As in e2e/phase-10/performance.spec.js: 1 Mbps down, 0.5 Mbps up, 400 ms round trip.
const PROFILE = {
  offline: false,
  latency: 400,
  downloadThroughput: 125_000,
  uploadThroughput: 62_500,
};
const RUNS = 5;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

// Phase 13 v1-draft crisis item (supabase/seed.sql) and a calm check-in (e2e/helpers/checkin.js).
const SELF_HARM = 'I am thinking about hurting myself or ending my life.';
const CALM = {
  mood: 'Okay',
  c1: 'Not at all',
  c2: 'Not at all',
  c3: 'Not at all',
  c4: 'Very much',
  stress: 'A little',
};

const steps = [];
const perf = {};
const fnCalls = [];
function record(name, ok, detail = '') {
  steps.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`);
}
async function step(name, fn) {
  try {
    record(name, true, (await fn()) ?? '');
    return true;
  } catch (e) {
    record(
      name,
      false,
      String(e.message ?? e)
        .split(/\r?\n/)[0]
        .slice(0, 200),
    );
    return false;
  }
}
const say = (msg) => console.log(`\n>>> ${msg}\n`);

// Local rehearsal only: Mailpit, the seed password and .dev-totp.json.
let local;
if (LOCAL) {
  const auth = await import('../e2e/helpers/auth.js');
  const { totp } = await import('./totp.js');
  local = {
    ...auth,
    totp,
    student: 'student.full@example.test',
    staff: 'guidance.one@example.test',
  };
}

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
    await page.goto(BASE + path, { waitUntil: 'commit' });
    await ready(page);
    usable.push(Date.now() - start);
    // The paint entry can be queued a moment after the content shows. Waiting for it does not
    // change its value, which is the time of the first paint.
    await page
      .waitForFunction(
        () => globalThis.performance.getEntriesByName('first-contentful-paint').length > 0,
        null,
        { timeout: 5_000 },
      )
      .catch(() => {});
    fcps.push(
      await page.evaluate(
        () =>
          globalThis.performance.getEntriesByName('first-contentful-paint')[0]?.startTime ??
          Infinity,
      ),
    );
    await page.close();
  }
  return {
    fcp: Math.round(median(fcps)),
    usable: median(usable),
    fcps: fcps.map(Math.round),
    usables: usable,
  };
}
function perfStep(name, r) {
  perf[name] = r;
  record(
    `performance: ${name}: first paint ${r.fcp} ms (target 3000), usable ${r.usable} ms (target 5000)`,
    r.fcp <= 3000 && r.usable <= 5000,
    `runs: paint ${r.fcps.join('/')}, usable ${r.usables.join('/')}`,
  );
}
function watchFunctions(page, who) {
  page.on('response', (r) => {
    const m = r.url().match(/\/functions\/v1\/([a-z-]+)/);
    if (m && r.request().method() === 'POST') fnCalls.push({ who, fn: m[1], status: r.status() });
  });
}

const browser = await chromium.launch({ headless: LOCAL });
try {
  // ---------- 1. Public: the landing page, and the hotlines with the network blocked ----------
  const pub = await browser.newContext();
  const p = await pub.newPage();
  await step('public landing page loads', async () => {
    const res = await p.goto(BASE + '/');
    const h1 = p.getByRole('heading', { level: 1 }).first();
    await h1.waitFor();
    if (res.status() !== 200) throw new Error(`HTTP ${res.status()}`);
    return `heading "${(await h1.innerText()).trim()}"`;
  });
  await step('hotlines show on /help with the network blocked', async () => {
    await p.evaluate(async () => {
      await globalThis.navigator.serviceWorker.ready;
    });
    await p.reload(); // now controlled by the service worker
    await pub.setOffline(true);
    await p.goto(BASE + '/help').catch(() => {}); // answered by the service worker
    const card = p.locator('[aria-labelledby="hotlines-title"]');
    await card.waitFor({ timeout: 10_000 });
    const n = await card.locator('a[href^="tel:"]').count();
    await pub.setOffline(false);
    if (n < 2) throw new Error(`${n} call links`);
    return `${n} call links offline`;
  });
  await pub.close();

  // ---------- 2. Student: emailed code, performance, check-in, guides, journal ----------
  const stu = await browser.newContext({ serviceWorkers: 'block' });
  const s = await stu.newPage();
  watchFunctions(s, 'student');
  // The student's name, from the app's own my_account() answer. Kept in memory only, to find this
  // run's crisis card among the others; never printed or saved.
  let studentName = null;
  s.on('response', async (r) => {
    if (!r.url().includes('/rest/v1/rpc/my_account') || !r.ok()) return;
    const j = await r.json().catch(() => null);
    if (j?.full_name) studentName = j.full_name;
  });
  const studentIn = await step('student signs in with an emailed code', async () => {
    await s.goto(BASE + '/login');
    if (LOCAL) {
      await local.clearInbox(local.student);
      await s.getByLabel('School email address').fill(local.student);
      await s.getByRole('button', { name: 'Send me a code' }).click();
      await s.getByLabel('6-digit code').fill(await local.latestCode(local.student));
      await s.getByRole('button', { name: 'Log in' }).click();
    } else {
      say(
        'STUDENT: in the browser window, type the TEST student email and press "Send me a code". ' +
          'Then type the code from that inbox and press "Log in". (5 minutes)',
      );
    }
    await s.waitForURL(/\/check-in$/, { timeout: WAIT_FOR_PERSON });
    return 'reached /check-in';
  });

  if (studentIn) {
    // Measured first, before this run adds a check-in.
    await step('performance run: check-in and resources (5 visits each, throttled)', async () => {
      perfStep(
        'check-in',
        await measure(stu, '/check-in', (pg) =>
          pg.getByRole('radiogroup').first().waitFor({ timeout: 60_000 }),
        ),
      );
      perfStep(
        'resources',
        await measure(stu, '/resources', (pg) =>
          pg
            .getByRole('heading', { level: 1, name: 'Suggested for you' })
            .waitFor({ timeout: 60_000 }),
        ),
      );
    });

    await step('calm check-in saves; evaluate-checkin accepts the user token', async () => {
      await s.goto(BASE + '/check-in');
      const save = s.getByRole('button', { name: 'Save check-in' });
      await s.getByRole('radiogroup').or(save).first().waitFor();
      for (let i = 0; i < 10 && !(await save.isVisible()); i += 1) {
        const group = s.getByRole('radiogroup');
        if ((await group.count()) > 0) {
          const column = (await group.getAttribute('aria-labelledby')).replace(/-legend$/, '');
          await group.getByRole('radio', { name: CALM[column], exact: true }).click();
        }
        await s.getByRole('button', { name: 'Next' }).click();
      }
      const saved = s.waitForResponse(
        (r) => r.url().includes('/rest/v1/checkins') && r.request().method() === 'POST',
      );
      const evaluated = s.waitForResponse((r) =>
        r.url().includes('/functions/v1/evaluate-checkin'),
      );
      await save.click();
      const [insert, fn] = [await saved, await evaluated];
      if (insert.status() !== 201) throw new Error(`check-in insert HTTP ${insert.status()}`);
      if (fn.status() !== 200) throw new Error(`evaluate-checkin HTTP ${fn.status()}`);
      await s.getByRole('heading', { name: 'Your check-in is saved' }).waitFor();
      return 'insert 201, evaluate-checkin 200';
    });

    await step('rank-resources accepts the user token (/resources)', async () => {
      const ranked = s.waitForResponse((r) => r.url().includes('/functions/v1/rank-resources'));
      await s.goto(BASE + '/resources');
      const r = await ranked;
      if (r.status() !== 200) throw new Error(`rank-resources HTTP ${r.status()}`);
      await s.getByRole('heading', { level: 1, name: 'Suggested for you' }).waitFor();
      return 'HTTP 200';
    });

    await step('journal opens with its own emailed code', async () => {
      await s.goto(BASE + '/journal');
      await s.getByRole('heading', { name: 'Your journal is locked' }).waitFor();
      // Exact name: during the one-minute wait the button reads "Send me a code in N seconds".
      const send = s.getByRole('button', { name: 'Send me a code', exact: true });
      await send.waitFor({ timeout: 90_000 });
      const unlocked = s.waitForResponse(
        (r) => r.url().includes('/rest/v1/rpc/journal_unlock') && r.request().method() === 'POST',
        { timeout: WAIT_FOR_PERSON },
      );
      if (LOCAL) {
        await local.clearInbox(local.student);
        await send.click();
        const code = await local.latestCode(local.student);
        await s.waitForTimeout(1_100); // the journal counts only a code typed in a later second
        await s.getByLabel('6-digit code').fill(code);
        await s.getByRole('button', { name: 'Open my journal' }).click();
      } else {
        await send.click();
        say(
          'JOURNAL: a NEW code is on its way to the test student inbox. Type it in the browser ' +
            'window and press "Open my journal". (5 minutes)',
        );
      }
      const r = await unlocked;
      if (r.status() !== 200) throw new Error(`journal_unlock HTTP ${r.status()}`);
      await s.getByRole('heading', { name: 'Your journal is locked' }).waitFor({ state: 'hidden' });
      return 'journal_unlock 200';
    });
  }

  // ---------- 3. Guidance: password and authenticator code, performance, queue ----------
  const gui = await browser.newContext({ serviceWorkers: 'block' });
  const g = await gui.newPage();
  watchFunctions(g, 'guidance');
  const staffIn = await step('guidance signs in with password and authenticator code', async () => {
    await g.goto(BASE + '/staff/login');
    if (LOCAL) {
      await g.getByLabel('Work email address').fill(local.staff);
      await g.getByLabel('Password', { exact: true }).fill(local.PASSWORD);
      await g.getByRole('button', { name: 'Continue' }).click();
      await g
        .getByLabel('Security verification code')
        .fill(local.totp(local.staffSecret(local.staff)));
      await g.getByRole('button', { name: 'Verify' }).click();
    } else {
      say(
        'GUIDANCE: a SECOND browser window opened. In it, sign in as the demo guidance account ' +
          '(its password is in .staging-accounts.json), then type the code from the authenticator ' +
          'app and press "Verify". Leave the student window open. (5 minutes)',
      );
    }
    await g.waitForURL(/\/staff\/queue$/, { timeout: WAIT_FOR_PERSON });
    return 'reached /staff/queue';
  });

  if (staffIn) {
    await step('performance run: guidance queue (5 visits, throttled)', async () => {
      perfStep(
        'queue',
        await measure(gui, '/staff/queue', (pg) =>
          pg
            .getByRole('heading', { level: 1, name: 'Support requests' })
            .waitFor({ timeout: 60_000 }),
        ),
      );
    });
    await step('queue lists the demo requests', async () => {
      await g.goto(BASE + '/staff/queue');
      await g.getByRole('heading', { level: 1, name: 'Support requests' }).waitFor();
      const rows = g.getByRole('table').first().getByRole('row');
      await rows.nth(1).waitFor({ timeout: 15_000 });
      return `${(await rows.count()) - 1} rows`;
    });
  }

  // ---------- 4. Crisis alert: the student ticks a crisis item; the open dashboard is told ----------
  if (studentIn && staffIn) {
    await step('crisis alert reaches the open dashboard; acknowledged and resolved', async () => {
      let at = 'start';
      try {
        at = 'opening the queue';
        await g.goto(BASE + '/staff/queue');
        await g.getByRole('heading', { level: 1, name: 'Support requests' }).waitFor();
        await g.waitForTimeout(2_000); // let the Realtime subscription join
        at = 'student opening the check-in';
        await s.goto(BASE + '/check-in');
        const raised = s.waitForResponse(
          (r) => r.url().includes('/rest/v1/crisis_events') && r.request().method() === 'POST',
        );
        at = 'student ticking the crisis item';
        await s.getByLabel(SELF_HARM).click();
        const r = await raised;
        if (r.status() !== 201) throw new Error(`crisis event HTTP ${r.status()}`);
        at = 'student seeing "The guidance office has been told."';
        await s.getByText('The guidance office has been told.').waitFor();
        const told = Date.now();
        at = 'the alert on the open dashboard';
        await g.getByText('A new crisis event was raised.').waitFor({ timeout: 15_000 });
        const alertMs = Date.now() - told;
        at = 'opening the crisis channel';
        await g.getByRole('link', { name: 'Open crisis channel' }).first().click();
        // Active events are listed oldest first, and the demo data has one of its own: take the
        // newest card for this student.
        let cards = g.getByRole('article').filter({ hasText: SELF_HARM });
        if (studentName) cards = cards.filter({ hasText: studentName });
        const card = cards.last();
        at = "finding this run's crisis card";
        await card.waitFor();
        at = 'pressing Acknowledge';
        await card.getByRole('button', { name: 'Acknowledge' }).click();
        at = 'seeing "Acknowledged by"';
        await card.getByText(/Acknowledged by/).waitFor();
        at = 'pressing Mark resolved';
        await card.getByRole('button', { name: 'Mark resolved' }).click();
        at = 'the resolved table';
        await g.getByRole('table', { name: 'Crisis events resolved in the last 7 days' }).waitFor();
        return `alert shown ${alertMs} ms after the student saw "told"; acknowledged and resolved`;
      } catch (e) {
        throw new Error(`${at}: ${String(e.message ?? e).split(/\r?\n/)[0]}`, { cause: e });
      }
    });
  }
} finally {
  await browser.close();
  mkdirSync(REPORT_DIR, { recursive: true });
  writeFileSync(
    REPORT,
    JSON.stringify(
      {
        site: BASE,
        when: new Date().toISOString(),
        local: LOCAL,
        steps,
        performance: perf,
        edgeFunctionCalls: fnCalls,
      },
      null,
      2,
    ),
  );
  const passed = steps.filter((x) => x.ok).length;
  console.log(`\n${passed} of ${steps.length} steps passed. Report: ${REPORT}`);
  console.log(
    `Edge Function calls: ${fnCalls.map((c) => `${c.fn} ${c.status}`).join(', ') || 'none'}`,
  );
  if (passed !== steps.length) process.exitCode = 1;
}
