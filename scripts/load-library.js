// Loads the HingaWeb resource library (scripts/resource-library.js) as DRAFTS awaiting the guidance
// office's approval (docs/runbook.md section 7). It never publishes: each guide goes live only when
// the office approves it on its Resources screen. A guide whose link is already stored is skipped.
//
// Usage:
//   node scripts/load-library.js           prints the SQL (for the pilot database, run by its owner)
//   node scripts/load-library.js --local   adds the drafts to the LOCAL stack (docker exec psql)
// --local refuses unless .env.local points at 127.0.0.1 or localhost, like scripts/demo-seed.js.
// Do not run it on top of the demo records: those already hold the library (scripts/demo-data.js).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './lib.js';
import { libraryDraftSql, libraryGuides } from './resource-library.js';

const sql = libraryDraftSql();
if (!process.argv.includes('--local')) {
  process.stdout.write(sql);
  process.exit(0);
}

function fail(msg) {
  console.error(`load-library: ${msg}`);
  process.exit(1);
}

const envPath = join(ROOT, '.env.local');
if (!existsSync(envPath)) fail('.env.local not found; --local only runs against the local stack.');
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

const psql = (input, extra = []) =>
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      `supabase_db_${projectId}`,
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
    { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] },
  );

const links = libraryGuides()
  .map((g) => `'${g.url.replace(/'/g, "''")}'`)
  .join(', ');
const count = (where) =>
  psql(`select count(*) from public.resources where url in (${links})${where};`, [
    '-t',
    '-A',
  ]).trim();
const before = count('');
psql(sql);
console.log(
  `load-library: ${Number(count('')) - Number(before)} drafts added (${before} of ${libraryGuides().length} were already stored); ` +
    `${count(' and verified_at is not null')} of the library's guides are published.`,
);
