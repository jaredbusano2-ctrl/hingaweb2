// DEMO MODE ONLY (docs/demo.md). Adds fictional sample records to the LOCAL database, on top of
// supabase/seed.sql, so demos and screenshots look real. NEVER run against a hosted project
// (hingaweb-staging has its own runner, scripts/staging-seed.js).
// Usage: npx supabase db reset && node scripts/demo-seed.js
// Applies the SQL through `docker exec` into the local Supabase db container (psql), so it needs
// no extra npm packages. The records themselves are in scripts/demo-data.js.
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './lib.js';
import { demoSql } from './demo-data.js';
import { DEV_STAFF_SECRETS } from '../src/features/auth/devTotp.js';

// ---- 1. Refuse anything that is not the local stack ----
const envPath = join(ROOT, '.env.local');
if (!existsSync(envPath))
  fail('.env.local not found; demo-seed only runs against the local stack.');
const urlLine = readFileSync(envPath, 'utf8').match(/^\s*VITE_SUPABASE_URL\s*=\s*["']?([^"'\s]+)/m);
let host = '';
try {
  host = new URL(urlLine?.[1] ?? '').hostname;
} catch {
  /* handled below */
}
if (host !== '127.0.0.1' && host !== 'localhost')
  fail(
    `VITE_SUPABASE_URL in .env.local is not local (host "${host || 'missing'}"). Refusing to run.`,
  );

const projectId = readFileSync(join(ROOT, 'supabase/config.toml'), 'utf8').match(
  /^project_id\s*=\s*"([^"]+)"/m,
)?.[1];
const container = `supabase_db_${projectId}`;

function fail(msg) {
  console.error(`demo-seed: ${msg}`);
  process.exit(1);
}

function psql(sql, extra = []) {
  return execFileSync(
    'docker',
    [
      'exec',
      '-i',
      container,
      'psql',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-q',
      ...extra,
    ],
    { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] },
  );
}

// ---- 2. Only once per reset ----
const already = psql(
  "select count(*) from auth.users where email like 'demo.student%@example.test';",
  ['-t', '-A'],
).trim();
if (already !== '0')
  fail('demo records are already loaded. Run `npx supabase db reset` first, then run this again.');

// ---- 3. The records (the seed's local password, as in supabase/seed.sql) ----
let demo;
try {
  demo = demoSql({ studentPassword: 'LocalOnly-Pass-2026' });
} catch (e) {
  fail(e.message);
}

// ---- 4. Staff 2FA for the dev server (from branch dev-staff-2fa, merged 2026-12-15) ----
// guidance.one and admin.one get a TOTP factor with the fixed local-only secret in
// src/features/auth/devTotp.js, so the dev server's /staff/verify can show their current code.
// The secrets also go to .dev-totp.json (git-ignored) for the e2e helpers; dev-enrol-totp.js then
// reports "already enrolled".
const STAFF_FACTORS = [
  ['guidance.one@example.test', '55555555-5555-4555-8555-555555555555', '55555555-5555-4555-8555-000000000001'],
  ['admin.one@example.test', '66666666-6666-4666-8666-666666666666', '66666666-6666-4666-8666-000000000001'],
];
const staffTotpSql = `-- Staff 2FA (TOTP) factors for the dev accounts
delete from auth.mfa_factors where user_id in (${STAFF_FACTORS.map(([, user]) => `'${user}'`).join(', ')});
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret) values
${STAFF_FACTORS.map(([email, user, id]) => `  ('${id}', '${user}', 'HingaWeb', 'totp', 'verified', now(), now(), '${DEV_STAFF_SECRETS[email]}')`).join(',\n')};`;

// ---- 5. Apply ----
psql([...demo.sql, staffTotpSql].join('\n\n') + '\n');
const devTotpFile = join(ROOT, '.dev-totp.json');
const saved = existsSync(devTotpFile) ? JSON.parse(readFileSync(devTotpFile, 'utf8')) : {};
for (const [email] of STAFF_FACTORS) saved[email] = DEV_STAFF_SECRETS[email];
writeFileSync(devTotpFile, JSON.stringify(saved, null, 2));
console.log(`demo-seed: ${demo.summary}; staff 2FA factors for guidance.one and admin.one.`);
