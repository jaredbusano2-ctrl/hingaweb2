// Playwright helpers. LOCAL stack only (seed accounts from 00 Section 13.4).
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { totp } from '../../scripts/totp.js';

export const PASSWORD = 'LocalOnly-Pass-2026';

export function staffSecret(email) {
  const saved = JSON.parse(readFileSync('.dev-totp.json', 'utf8'));
  if (!saved[email])
    throw new Error(`No TOTP secret for ${email}. Run: node scripts/dev-enrol-totp.js`);
  return saved[email];
}

const MAILPIT = 'http://127.0.0.1:54324/api/v1';
const inboxQuery = (to) => `${MAILPIT}/search?query=${encodeURIComponent(`to:"${to}"`)}`;

/** Deletes every local email to `to`, so the next one read is the newest code. */
export async function clearInbox(to) {
  await fetch(inboxQuery(to), { method: 'DELETE' });
}

/** Phase 12: the 6-digit code in the newest email to `to` (local Mailpit, port 54324). */
export async function latestCode(to) {
  for (let i = 0; i < 40; i += 1) {
    const body = await (await fetch(inboxQuery(to))).json();
    if (body.messages?.length) {
      const msg = await (await fetch(`${MAILPIT}/message/${body.messages[0].ID}`)).json();
      const code = (msg.Text || msg.HTML || '').match(/\b(\d{6})\b/);
      if (code) return code[1];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No code email found for ${to}`);
}

/**
 * LOCAL ONLY: the API address and publishable key, read from .env.local the way
 * scripts/dev-enrol-totp.js reads them (and refused unless the address is local).
 */
export function localApi() {
  const env = {};
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2];
  }
  if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(env.VITE_SUPABASE_URL ?? '')) {
    throw new Error('Refusing to run: VITE_SUPABASE_URL is not a local address.');
  }
  const url = env.VITE_SUPABASE_URL;
  return {
    url,
    key: env.VITE_SUPABASE_PUBLISHABLE_KEY,
    // supabase-js keeps the session in localStorage under this key
    storageKey: `sb-${new URL(url).hostname.split('.')[0]}-auth-token`,
  };
}

/**
 * Phase 12 tests only: a session made with the seed password, which the student screens no longer
 * offer. Its amr claim holds "password" and no email code, so the journal stays locked.
 */
export async function passwordSession(email) {
  const api = localApi();
  const sb = createClient(api.url, api.key, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  return { api, session: data.session };
}

/** Phase 12: students log in with an emailed code (no password). */
export async function studentLogin(page, email) {
  await clearInbox(email);
  await page.goto('/login');
  await page.getByLabel('School email address').fill(email);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await page.getByLabel('6-digit code').fill(await latestCode(email));
  await page.getByRole('button', { name: 'Log in' }).click();
}

export async function staffLogin(page, email) {
  await page.goto('/staff/login');
  await page.getByLabel('Work email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/staff\/verify$/);
  await page.getByLabel('Security verification code').fill(totp(staffSecret(email)));
  await page.getByRole('button', { name: 'Verify' }).click();
}

/** Latest email sent to `to` through the local Mailpit (port 54324). Returns the first auth link. */
export async function latestAuthLink(to) {
  for (let i = 0; i < 20; i += 1) {
    const body = await (await fetch(inboxQuery(to))).json();
    if (body.messages?.length) {
      const msg = await (await fetch(`${MAILPIT}/message/${body.messages[0].ID}`)).json();
      const link = (msg.Text || msg.HTML).match(/https?:\/\/[^\s"<>]+\/auth\/v1\/verify[^\s"<>]+/);
      if (link) return link[0].replace(/&amp;/g, '&');
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No auth email found for ${to}`);
}
