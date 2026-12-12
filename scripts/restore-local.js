// Deployment step D4 · 2.1.6.4.3 restore test. Loads a weekly backup made by scripts/backup.js into
// the LOCAL Supabase stack, to prove that the backup can be read and restored. The custodian runs it
// on the same computer that makes the backups (docs/runbook.md, section 3).
//
//   BACKUP_PASSPHRASE=... node scripts/restore-local.js <file.hwbak> --yes
//
// It never connects to a hosted project: it takes no connection string and talks only to this
// repository's local database container (project_id in supabase/config.toml) through
// `docker exec`. It resets that database first, so everything in it is replaced. The decrypted SQL
// stays in memory and is never written to disk.
//
//   1. Decrypt the backup. A wrong passphrase or a damaged file stops here.
//   2. `supabase db reset --local --no-seed`: this repository's migrations, without the seed.
//   3. Load data.sql in one transaction, with triggers off, after emptying the tables it fills.
//   4. Compare every table's row count with the backup, and the backup's public tables with the
//      local ones. Any difference fails the test.
//
// When the test is done, run `npx supabase db reset` to remove the restored data.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decryptBundle } from './backup.js';
import { ROOT } from './lib.js';

const CLI = join(ROOT, 'node_modules', 'supabase', 'dist', 'supabase.js');
const IDENT = '(?:"([^"]+)"|([a-z_][a-z0-9_$]*))';
const COPY_LINE = new RegExp(`^COPY ${IDENT}\\.${IDENT} `);

/** data.sql -> Map of "schema.table" -> number of rows in its COPY block (one row per line). */
export function copyCounts(dataSql) {
  const counts = new Map();
  let table = null;
  let rows = 0;
  for (const raw of dataSql.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (table === null) {
      const m = line.match(COPY_LINE);
      if (m) {
        table = `${m[1] ?? m[2]}.${m[3] ?? m[4]}`;
        rows = 0;
      }
    } else if (line === '\\.') {
      counts.set(table, rows);
      table = null;
    } else {
      rows += 1;
    }
  }
  if (table !== null) throw new Error(`data.sql ends inside the rows of ${table}: damaged backup`);
  return counts;
}

/** schema.sql -> the names of the public tables it creates, sorted. */
export function publicTables(schemaSql) {
  const re = new RegExp(`^CREATE TABLE (?:IF NOT EXISTS )?(?:"public"|public)\\.${IDENT}`, 'gm');
  return [...schemaSql.matchAll(re)].map((m) => m[1] ?? m[2]).sort();
}

/** roles.sql -> how many roles it creates. The local stack has only Supabase's own roles. */
export function createdRoles(rolesSql) {
  return (rolesSql.match(/^CREATE ROLE /gm) ?? []).length;
}

/** "schema.table" -> "schema"."table" */
export function quoted(table) {
  return table
    .split('.')
    .map((part) => `"${part.replace(/"/g, '""')}"`)
    .join('.');
}

/** The SQL that empties the tables a backup fills, then loads its data, triggers off. */
export function loadSql(dataSql, tables) {
  return [
    'SET session_replication_role = replica;',
    tables.length ? `TRUNCATE ${tables.map(quoted).join(', ')};` : '',
    dataSql,
  ].join('\n');
}

/** One query that counts the rows of every table, as "schema.table<TAB>count" lines. */
export function countSql(tables) {
  return (
    tables
      .map((t) => `select '${t.replace(/'/g, "''")}', count(*) from ${quoted(t)}`)
      .join('\nunion all\n') + ';'
  );
}

function localContainer() {
  const toml = readFileSync(join(ROOT, 'supabase', 'config.toml'), 'utf8');
  const id = toml.match(/^project_id\s*=\s*"([^"]+)"/m)?.[1];
  if (!id) throw new Error('supabase/config.toml has no project_id. Run this from the repo root.');
  return `supabase_db_${id}`;
}

function psql(container, sql, extra = []) {
  return execFileSync(
    'docker',
    ['exec', '-i', container, 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', ...extra],
    { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 },
  );
}

/** psql's error text without row contents: a failing COPY line can quote a student's data. */
export function scrub(message) {
  return String(message)
    .split('\n')
    .filter((line) => !/^\s*(DETAIL|LINE \d+):/.test(line))
    .map((line) => line.replace(/(COPY [^,]+, line \d+)(, column [^:]+)?: .*/, '$1$2'))
    .join('\n')
    .trim();
}

function run() {
  const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!file)
    throw new Error('Give the backup file: node scripts/restore-local.js <file.hwbak> --yes');
  if (!process.argv.includes('--yes')) {
    throw new Error(
      'This replaces everything in the LOCAL database with the backup. Run again with --yes.',
    );
  }
  if (!existsSync(file)) throw new Error(`${file} does not exist`);
  if (!existsSync(CLI)) throw new Error('run this from the repo root, after `npm install`');
  const passphrase = process.env.BACKUP_PASSPHRASE;
  if (!passphrase)
    throw new Error('Set BACKUP_PASSPHRASE (the passphrase the backup was made with)');

  const container = localContainer();
  const running = execFileSync(
    'docker',
    ['ps', '--filter', `name=^/${container}$`, '--format', '{{.Names}}'],
    { encoding: 'utf8' },
  ).trim();
  if (running !== container) {
    throw new Error(
      `the local database (${container}) is not running. Run \`npx supabase start\`.`,
    );
  }

  // ---- 1. Decrypt ----
  const buf = readFileSync(file);
  let files;
  try {
    files = decryptBundle(buf, passphrase);
  } catch (e) {
    if (/Not a HingaWeb backup/.test(e.message)) throw e;
    throw new Error('could not decrypt: wrong passphrase, or the file is damaged', { cause: e });
  }
  for (const name of ['roles.sql', 'schema.sql', 'data.sql']) {
    if (typeof files[name] !== 'string') throw new Error(`the backup has no ${name}`);
  }
  console.log(`restore-local: ${file}`);
  console.log(`restore-local: sha256 ${createHash('sha256').update(buf).digest('hex')}`);
  const counts = copyCounts(files['data.sql']);
  const tables = [...counts.keys()];
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  console.log(`restore-local: decrypted; data.sql holds ${tables.length} tables, ${total} rows`);

  // ---- 2. Reset the local database: migrations only ----
  // The repository's own Supabase CLI, run by Node directly (no shell), like staging-seed.js.
  console.log('restore-local: resetting the LOCAL database (migrations, no seed)...');
  execFileSync(
    process.execPath,
    [CLI, 'db', 'reset', '--local', '--no-seed', '--yes', '--agent', 'no'],
    { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'] },
  );

  // ---- 3. Load the data in one transaction ----
  // supabase_admin is the local superuser: it may turn triggers off and fill the auth tables.
  const admin = ['-U', 'supabase_admin', '-d', 'postgres'];
  psql(container, loadSql(files['data.sql'], tables), [
    ...admin,
    '--single-transaction',
    '-f',
    '-',
  ]);
  console.log('restore-local: data.sql loaded');

  // ---- 4. Compare ----
  const here = new Map(
    psql(container, countSql(tables), [...admin, '-A', '-t', '-F', '\t'])
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [t, n] = line.split('\t');
        return [t, Number(n)];
      }),
  );
  const wrong = tables.filter((t) => here.get(t) !== counts.get(t));
  for (const t of wrong) {
    console.error(`restore-local: ${t}: ${counts.get(t)} rows in the backup, ${here.get(t)} here`);
  }
  console.log(
    `restore-local: rows match the backup in ${tables.length - wrong.length} of ${tables.length} tables`,
  );
  for (const t of tables.filter((x) => x.startsWith('public.'))) {
    console.log(`  ${t.padEnd(28)} ${counts.get(t)}`);
  }

  const backupPublic = publicTables(files['schema.sql']);
  const localPublic = psql(
    container,
    "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1;",
    [...admin, '-A', '-t'],
  )
    .split('\n')
    .filter(Boolean);
  const missingHere = backupPublic.filter((t) => !localPublic.includes(t));
  const notInBackup = localPublic.filter((t) => !backupPublic.includes(t));
  console.log(
    `restore-local: public tables: ${backupPublic.length} in the backup, ${localPublic.length} here` +
      (missingHere.length || notInBackup.length
        ? `; only in the backup: ${missingHere.join(', ') || 'none'}; only here: ${notInBackup.join(', ') || 'none'}`
        : ', same names'),
  );
  const roles = createdRoles(files['roles.sql']);
  console.log(
    roles
      ? `restore-local: NOTE roles.sql creates ${roles} role(s); a recovery into a new project must run it first`
      : "restore-local: roles.sql creates no roles (the local stack has Supabase's own)",
  );

  const ok = wrong.length === 0 && missingHere.length === 0 && notInBackup.length === 0;
  console.log(
    ok
      ? '\nRESTORE TEST PASSED. The local database now holds the backup data.'
      : '\nRESTORE TEST FAILED (see above). The local database holds what could be loaded.',
  );
  console.log('When you are done, run `npx supabase db reset` to remove it.');
  if (!ok) process.exitCode = 1;
}

if (process.argv[1] && process.argv[1].endsWith('restore-local.js')) {
  try {
    run();
  } catch (e) {
    console.error(`restore-local: ${scrub(e.stderr || e.message)}`);
    process.exit(1);
  }
}
