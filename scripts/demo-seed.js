// DEMO MODE ONLY (docs/demo.md). Adds fictional sample records to the LOCAL database, on top of
// supabase/seed.sql, so demos and screenshots look real. NEVER run against a hosted project
// (hingaweb-staging has its own runner, scripts/staging-seed.js).
// Usage: npx supabase db reset && node scripts/demo-seed.js
// Applies the SQL through `docker exec` into the local Supabase db container (psql), so it needs
// no extra npm packages. The records themselves are in scripts/demo-data.js.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './lib.js';
import { demoSql } from './demo-data.js';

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

// ---- 4. Apply ----
psql(demo.sql.join('\n\n') + '\n');
console.log(`demo-seed: ${demo.summary}`);
