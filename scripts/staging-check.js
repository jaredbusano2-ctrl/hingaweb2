// Staging quick checks: read only, nothing is changed. Run them from the repo root after every
// redeploy of staging and after every change to hingaweb-staging's Supabase settings:
//
//   npm run check:staging
//
// Part 1 reads the auth settings of hingaweb-staging through the Supabase Management API
// (docs/deploy/supabase-dashboard-steps.md, sections 1 to 4). It fails if the Site URL or a
// redirect URL is a local address or not the staging address, if the email code is not 6 digits
// valid for 600 seconds, if the "Magic link" or "Confirm signup" email lacks {{ .Token }} (the
// code) or holds {{ .ConfirmationURL }} (a sign-in link), or if custom SMTP is off. Added on
// 14 December 2026: staging still had Supabase's defaults (Site URL http://localhost:3000, link
// emails, the built-in sender), so a student got a sign-in link instead of a code.
//
// Part 1 needs a Supabase access token (https://supabase.com/dashboard/account/tokens): set
// SUPABASE_ACCESS_TOKEN, or paste it at the hidden prompt. The token is never printed or saved,
// and the output never shows the SMTP login, password or sender address.
//
// Part 2 checks the site, public pages only (it never signs in): the security headers, the served
// JavaScript, the landing page, the hotlines with the network blocked, the staff login page, and
// Content Security Policy errors. These are the 12 quick checks of deployment step D3.
import { DEMO_DIRECTORY } from '../src/content/demo-content.js';
import { SECRET_PATTERNS } from './check-bundle.js';

export const REF = 'tjlxojwqjjgomgeglxdf'; // hingaweb-staging, and no other project
export const SITE = 'https://hingaweb-staging.vercel.app';

const LOCAL_ADDRESS = /localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]/i;
const CODE = /\{\{\s*\.Token\s*\}\}/;
const LINK = /\{\{\s*\.ConfirmationURL\s*\}\}/;

/** The two emails a student gets: "Magic link" to log in, "Confirm signup" for a new account. */
export const CODE_EMAILS = [
  {
    name: '"Magic link" email (log in): the 6-digit code, no link',
    subject: 'mailer_subjects_magic_link',
    body: 'mailer_templates_magic_link_content',
  },
  {
    name: '"Confirm signup" email (new account): the 6-digit code, no link',
    subject: 'mailer_subjects_confirmation',
    body: 'mailer_templates_confirmation_content',
  },
];

/**
 * Part 1: the checks on the Management API's auth config (GET /v1/projects/{ref}/config/auth).
 * The details show only values that are not secret: never the SMTP login, password or sender.
 */
export function authChecks(config) {
  const c = config ?? {};
  const out = [];
  const add = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

  const site = String(c.site_url ?? '');
  add(`Site URL is ${SITE}`, site === SITE && !LOCAL_ADDRESS.test(site), site || '(empty)');

  const redirects = String(c.uri_allow_list ?? '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
  add(
    'redirect URLs: the staging address only',
    redirects.length > 0 &&
      redirects.every((u) => (u === SITE || u.startsWith(`${SITE}/`)) && !LOCAL_ADDRESS.test(u)),
    redirects.join(', ') || '(none)',
  );

  add(
    'email code: 6 digits, valid 600 seconds',
    c.mailer_otp_length === 6 && c.mailer_otp_exp === 600,
    `${c.mailer_otp_length ?? '?'} digits, ${c.mailer_otp_exp ?? '?'} seconds`,
  );

  for (const email of CODE_EMAILS) {
    const subject = String(c[email.subject] ?? '');
    const body = String(c[email.body] ?? '');
    const problems = [];
    if (!body.trim()) problems.push('empty, so Supabase sends its default link email');
    else {
      if (!CODE.test(body)) problems.push('no {{ .Token }}');
      if (LINK.test(body)) problems.push('holds {{ .ConfirmationURL }}, a sign-in link');
      if (!/HingaWeb/.test(subject + body)) problems.push('does not say HingaWeb');
    }
    add(email.name, problems.length === 0, problems.join('; ') || `subject "${subject}"`);
  }

  // The dashboard's "Enable custom SMTP" fills these. Without them Supabase's built-in sender is
  // used, which reaches only the project team, about 2 emails an hour.
  const smtp = Boolean(c.smtp_host && c.smtp_port && c.smtp_user && c.smtp_admin_email);
  add(
    "custom SMTP is on (not Supabase's built-in sender)",
    smtp,
    smtp
      ? `${c.smtp_host}:${c.smtp_port}, sender name "${c.smtp_sender_name ?? ''}"`
      : "off: Supabase's built-in sender reaches only the project team, about 2 emails an hour",
  );
  return out;
}

/** Settings in the dashboard steps (sections 2 and 6) that are shown here but not failed on. */
export function authNotes(config) {
  const c = config ?? {};
  return [
    `rate limits per 5 minutes per IP: sign-ups and sign-ins ${c.rate_limit_otp}, token ` +
      `verifications ${c.rate_limit_verify}, token refreshes ${c.rate_limit_token_refresh} ` +
      `(dashboard steps: 300, 300, 150); emails sent per hour: ${c.rate_limit_email_sent}`,
    `minimum password length: ${c.password_min_length} (dashboard steps: 12)`,
  ];
}

/** Reads one line from the terminal without showing it. */
function askHidden(question) {
  const { stdin, stdout } = process;
  return new Promise((resolve) => {
    let value = '';
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write('\n');
          resolve(value.trim());
          return;
        }
        if (ch === '\u0003') {
          // Ctrl+C
          stdin.setRawMode(false);
          stdout.write('\n');
          process.exit(130);
        }
        if (ch === '\b' || ch === '\u007f') value = value.slice(0, -1);
        else if (ch >= ' ') value += ch;
      }
    };
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function readAuthConfig() {
  let token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
  if (!token && process.stdin.isTTY) {
    token = await askHidden(
      'Supabase access token for part 1 (typing is hidden; make one at ' +
        'https://supabase.com/dashboard/account/tokens): ',
    );
  }
  if (!token) {
    throw new Error('no access token: set SUPABASE_ACCESS_TOKEN, or run this in a terminal');
  }
  const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/config/auth`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(
      `the Management API answered HTTP ${res.status}` +
        (res.status === 401 ? ': the token was refused' : ''),
    );
  }
  return res.json();
}

/** What vercel.json sends with every response, plus noindex on the staging address. */
const HEADERS = {
  'content-security-policy': (v) =>
    v.includes(`connect-src 'self' https://${REF}.supabase.co wss://${REF}.supabase.co;`) &&
    !v.includes('*.supabase.co') &&
    v.includes("frame-ancestors 'none'") &&
    v.includes("object-src 'none'"),
  'x-content-type-options': (v) => v === 'nosniff',
  'x-frame-options': (v) => v === 'DENY',
  'referrer-policy': (v) => v === 'no-referrer',
  'permissions-policy': (v) => v.includes('camera=()') && v.includes('geolocation=()'),
  'cross-origin-opener-policy': (v) => v === 'same-origin',
  'strict-transport-security': (v) => v.startsWith('max-age=63072000'),
  'x-robots-tag': (v) => v === 'noindex',
};

/** The demo hotlines (src/content/demo-content.js) with no visible Call link inside scope. */
async function missingHotlines(scope) {
  const missing = [];
  for (const h of DEMO_DIRECTORY.hotlines) {
    const link = scope.locator(`a[href="tel:${h.dial}"]`).first();
    const shown =
      (await link.count()) > 0 &&
      (await link.isVisible()) &&
      (await link.innerText()).includes(h.number);
    if (!shown) missing.push(h.number);
  }
  return missing;
}

/** Part 2: the 12 quick checks of deployment step D3, on public pages only. */
async function siteChecks(step) {
  for (const path of ['/', '/staff/login', '/help']) {
    await step(`security headers on ${path}`, async () => {
      const res = await fetch(SITE + path, { redirect: 'manual' });
      const wrong = Object.keys(HEADERS).filter((h) => !HEADERS[h](res.headers.get(h) ?? ''));
      if (res.status !== 200 || wrong.length) {
        throw new Error(
          `HTTP ${res.status}${wrong.length ? `; wrong or missing: ${wrong.join(', ')}` : ''}`,
        );
      }
      return `all ${Object.keys(HEADERS).length} present`;
    });
  }

  // The served JavaScript: the page's scripts and every script the service worker precaches.
  let js = '';
  await step('the JavaScript points at hingaweb-staging', async () => {
    const html = await (await fetch(`${SITE}/`)).text();
    const sw = await (await fetch(`${SITE}/sw.js`)).text();
    const paths = new Set([
      ...[...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]),
      // Minified workbox writes url:"assets/...", with or without quotes around the key.
      ...[...sw.matchAll(/(?:"url"|url)\s*:\s*"(assets\/[^"]+\.js)"/g)].map((m) => `/${m[1]}`),
    ]);
    for (const p of paths) js += await (await fetch(SITE + p)).text();
    if (!js.includes(`https://${REF}.supabase.co`)) throw new Error(`not in ${paths.size} files`);
    return `${paths.size} files`;
  });
  await step('the JavaScript has the publishable key and no secret key', async () => {
    const jwts = js.match(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g) ?? [];
    if (!js.includes('sb_publishable_')) throw new Error('no publishable key');
    if (SECRET_PATTERNS.some((p) => p.test(js)) || jwts.length) {
      throw new Error('a secret key or a JWT is in the served JavaScript');
    }
  });
  await step('the JavaScript has no local stack address', async () => {
    if (/(?:127\.0\.0\.1|localhost):54321/.test(js)) throw new Error('found :54321');
  });
  await step('demo content is on: the real hotlines are in the JavaScript', async () => {
    const missing = DEMO_DIRECTORY.hotlines.filter((h) => !js.includes(h.number));
    if (missing.length) throw new Error(`missing: ${missing.map((h) => h.number).join('; ')}`);
    return `${DEMO_DIRECTORY.hotlines.length} lines`;
  });

  // Imported here, so the unit tests of part 1 never load Playwright.
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL: SITE });
    const page = await context.newPage();
    const cspErrors = [];
    const otherHosts = new Set();
    page.on('console', (m) => {
      if (/Content Security Policy|Refused to (connect|load|execute)/i.test(m.text())) {
        cspErrors.push(m.text().slice(0, 160));
      }
    });
    page.on('request', (r) => {
      const { protocol, host } = new URL(r.url());
      if (
        protocol.startsWith('http') &&
        host !== new URL(SITE).host &&
        host !== `${REF}.supabase.co`
      ) {
        otherHosts.add(host);
      }
    });

    await step('public landing page loads', async () => {
      const res = await page.goto('/');
      const h1 = page.getByRole('heading', { level: 1 }).first();
      await h1.waitFor();
      if (res.status() !== 200) throw new Error(`HTTP ${res.status()}`);
      return `heading "${(await h1.innerText()).trim()}"`;
    });
    await step('hotlines show on /help with the network blocked', async () => {
      await page.evaluate(() => globalThis.navigator.serviceWorker.ready.then(() => true));
      await page.reload(); // now controlled by the service worker
      await context.setOffline(true);
      await page.goto('/help');
      const card = page.locator('[aria-labelledby="hotlines-title"]');
      await card.waitFor();
      const missing = await missingHotlines(card);
      if (missing.length) throw new Error(`no Call link for: ${missing.join('; ')}`);
      return `all ${DEMO_DIRECTORY.hotlines.length} Call links`;
    });
    await step('hotline section shows on / with the network blocked', async () => {
      await context.setOffline(true);
      await page.goto('/');
      const panel = page.getByRole('complementary', { name: 'If you need help right now' });
      await panel.waitFor();
      const missing = await missingHotlines(panel);
      if (missing.length) throw new Error(`no Call link for: ${missing.join('; ')}`);
      return `all ${DEMO_DIRECTORY.hotlines.length} Call links`;
    });
    await context.setOffline(false);
    await step('staff login page loads', async () => {
      const res = await page.goto('/staff/login');
      await page.locator('input[type="password"]').first().waitFor();
      if (res.status() !== 200) throw new Error(`HTTP ${res.status()}`);
      if (!(await page.locator('input[type="email"]').first().isVisible())) {
        throw new Error('no email field');
      }
      const h1 = await page.getByRole('heading', { level: 1 }).first().innerText();
      return `heading "${h1.trim()}"`;
    });
    await step('no Content Security Policy errors in the browser', async () => {
      if (cspErrors.length) throw new Error(cspErrors.join(' | '));
    });
    console.log(`INFO  other hosts the pages contacted: ${[...otherHosts].join(', ') || 'none'}`);
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && process.argv[1].endsWith('staging-check.js')) {
  const results = [];
  const record = (part, name, ok, detail = '') => {
    results.push({ part, ok });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`);
  };
  const siteStep = async (name, fn) => {
    try {
      record('site', name, true, (await fn()) ?? '');
    } catch (e) {
      const first = String(e.message ?? e).split(/\r?\n/)[0];
      record('site', name, false, first.slice(0, 300));
    }
  };

  console.log(`Part 1: the auth settings of hingaweb-staging (${REF}), read only`);
  try {
    const config = await readAuthConfig();
    for (const c of authChecks(config)) record('auth', c.name, c.ok, c.detail);
    for (const note of authNotes(config)) console.log(`INFO  ${note}`);
  } catch (e) {
    record('auth', 'auth settings read', false, e.message);
  }

  console.log(`\nPart 2: the site ${SITE}, public pages only`);
  try {
    await siteChecks(siteStep);
  } catch (e) {
    record('site', 'site checks ran to the end', false, String(e.message ?? e).split(/\r?\n/)[0]);
  }

  const passed = (part) => {
    const r = results.filter((x) => x.part === part);
    return `${r.filter((x) => x.ok).length} of ${r.length}`;
  };
  console.log(`\nAuth settings: ${passed('auth')} passed. Site: ${passed('site')} passed.`);
  if (results.some((x) => !x.ok)) process.exitCode = 1;
}
