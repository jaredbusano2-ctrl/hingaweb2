// STAGING ONLY. Loads the demo data (fictional people, docs/demo.md) onto the hosted project
// hingaweb-staging, and nowhere else. Never real student data. Run it yourself, once, from the
// repo root:
//
//   PowerShell:
//     $env:STAGING_TEST_STUDENT_EMAILS = "first.tester@example.com,second.tester@example.com"
//     node scripts/staging-seed.js
//
//   (STAGING_TEST_STUDENT_EMAILS is optional, at most two addresses. Set it only in your terminal.)
//
// It works through the Supabase CLI you are logged in to (`npx supabase login`), with
// `supabase db query`, so it needs no database password and no API key. Everything goes in ONE
// transaction: if any statement fails, nothing is saved.
//
// What it loads:
// - supabase/seed.sql (four seed students, guidance.one and admin.one, consent records, the v1-draft
//   crisis items, the seed resources), then the demo records from scripts/demo-data.js.
// - No shared password. Before the transaction commits, each staff account gets its own random
//   password, made on this machine and saved only in .staging-accounts.json (git ignores it), and
//   every student account has none: students sign in with an emailed code, and example.test
//   addresses receive no mail, so nobody can sign in as a demo student.
// - Up to two test student accounts from STAGING_TEST_STUDENT_EMAILS, with parental consent and
//   assent already recorded, so the guidance office can try the student side. The addresses are
//   never written to a file.
//
// Then it checks on the hosted database that staff data needs the authenticator code (MFA), and
// reminds you to register an authenticator on each demo staff account right away.
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from './lib.js';
import { demoSql, j, q } from './demo-data.js';

const STAGING_REF = 'tjlxojwqjjgomgeglxdf';
const STAGING_NAME = 'hingaweb-staging';
const SITE = 'https://hingaweb-staging.vercel.app';
const ACCOUNTS_FILE = join(ROOT, '.staging-accounts.json');
const CLI = join(ROOT, 'node_modules', 'supabase', 'dist', 'supabase.js');
const GUIDANCE_ID = '55555555-5555-4555-8555-555555555555';
const STAFF = [
  { id: GUIDANCE_ID, email: 'guidance.one@example.test', role: 'guidance' },
  {
    id: '66666666-6666-4666-8666-666666666666',
    email: 'admin.one@example.test',
    role: 'administrator',
  },
];
// supabase/seed.sql gives every account this local-only password. It must not survive on staging.
const SEED_PASSWORD = 'LocalOnly-Pass-2026';

const dir = mkdtempSync(join(tmpdir(), 'hingaweb-staging-'));

function fail(msg) {
  rmSync(dir, { recursive: true, force: true });
  console.error(`staging-seed: ${msg}`);
  process.exit(1);
}

/**
 * Runs the repo's Supabase CLI (no shell) and parses its JSON answer. `--agent no -o json` gives
 * the same plain JSON in any terminal. Throws with the CLI's stderr on failure.
 */
function supabase(args) {
  const out = execFileSync(process.execPath, [CLI, ...args, '--agent', 'no', '-o', 'json'], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 16 * 1024 * 1024,
  });
  const starts = [out.indexOf('['), out.indexOf('{')].filter((i) => i >= 0);
  if (!starts.length) throw new Error('the Supabase CLI gave no JSON answer.');
  const from = Math.min(...starts);
  // The answer is the JSON value; step back past anything the CLI printed after it.
  for (let end = out.length; end > from;) {
    try {
      return JSON.parse(out.slice(from, end));
    } catch {
      end = Math.max(out.lastIndexOf(']', end - 2), out.lastIndexOf('}', end - 2)) + 1;
    }
  }
  throw new Error('the Supabase CLI answer was not JSON.');
}

// Anything here means the demo data (or other accounts) are already on the project.
const COUNT_SQL = `select (select count(*) from auth.users) + (select count(*) from public.staff_accounts)
     + (select count(*) from public.crisis_items) + (select count(*) from public.resources) as n;`;

/** Runs SQL on hingaweb-staging (only) and returns the last statement's rows. */
function query(sql) {
  const file = join(dir, `q-${randomUUID()}.sql`);
  writeFileSync(file, sql, { mode: 0o600 });
  try {
    const res = supabase(['db', 'query', '--linked', '--project-ref', STAGING_REF, '--file', file]);
    return Array.isArray(res) ? res : (res.rows ?? []);
  } finally {
    rmSync(file, { force: true });
  }
}

try {
  // ---- 1. Refuse anything but hingaweb-staging, and run only once ----
  if (!existsSync(CLI))
    fail('run this from the repo root (node scripts/staging-seed.js), after `npm install`.');
  let projects;
  try {
    const res = supabase(['projects', 'list']);
    projects = Array.isArray(res) ? res : (res.projects ?? []);
  } catch {
    fail('the Supabase CLI could not list your projects. Run `npx supabase login` first.');
  }
  const project = projects.find((p) => p.ref === STAGING_REF);
  if (!project || project.name !== STAGING_NAME)
    fail(`project ${STAGING_REF} is not "${STAGING_NAME}" in your account. Refusing to run.`);
  const linkFile = join(ROOT, 'supabase', '.temp', 'project-ref');
  const linked = existsSync(linkFile) ? readFileSync(linkFile, 'utf8').trim() : '';
  if (linked !== STAGING_REF)
    fail(
      `this repo is linked to "${linked || 'nothing'}", not ${STAGING_NAME}. ` +
        `Run \`npx supabase link --project-ref ${STAGING_REF}\` first.`,
    );
  if (existsSync(ACCOUNTS_FILE))
    fail(
      '.staging-accounts.json already exists: the demo data was loaded before. Refusing to run.',
    );
  const [empty] = query(COUNT_SQL);
  if (Number(empty?.n) !== 0)
    fail('hingaweb-staging already has accounts or reference data. Refusing to load on top.');

  // ---- 2. Test students for the guidance office ----
  const emails = (process.env.STAGING_TEST_STUDENT_EMAILS ?? '')
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (emails.length > 2) fail('STAGING_TEST_STUDENT_EMAILS holds more than two addresses.');
  for (const e of emails) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) fail(`"${e}" is not an email address.`);
    if (e.endsWith('@example.test')) fail(`"${e}" is a test-only address that receives no mail.`);
  }
  if (new Set(emails).size !== emails.length)
    fail('STAGING_TEST_STUDENT_EMAILS repeats an address.');
  const testers = emails.map((email, i) => ({
    id: randomUUID(),
    email,
    meta: {
      account_type: 'student',
      full_name: `Test Student ${i === 0 ? 'One' : 'Two'}`,
      grade_level: 12,
      section: 'TEST-A',
      class_adviser: 'Ms. Demo Adviser',
    },
  }));

  // ---- 3. The SQL, in one transaction ----
  const passwords = new Map(STAFF.map((s) => [s.id, randomBytes(18).toString('base64url')]));
  const demo = demoSql({ studentPassword: null, oneTransaction: true });
  const sql = [
    'begin;',
    '-- supabase/seed.sql, as it is',
    readFileSync(join(ROOT, 'supabase', 'seed.sql'), 'utf8'),
    '-- The demo records (scripts/demo-data.js)',
    ...demo.sql,
    '-- Test students (consent already recorded)',
    ...testers.flatMap((t) => [
      `select pg_temp.seed_user(${q(t.id)}, ${q(t.email)}, ${j(t.meta)});`,
      `insert into public.consent_records (student_id, type, instrument_version) values
  (${q(t.id)}, 'parental', 'parental-v1'), (${q(t.id)}, 'assent', 'assent-en-v1');`,
    ]),
    '-- No shared password: a random one per staff account, none for students',
    ...STAFF.map(
      (s) =>
        `update auth.users set encrypted_password = extensions.crypt(${q(passwords.get(s.id))}, extensions.gen_salt('bf')) where id = ${q(s.id)};`,
    ),
    "update auth.users set encrypted_password = '' where raw_user_meta_data ->> 'account_type' = 'student';",
    "update public.staff_accounts set display_name = replace(display_name, '(dev)', '(demo)');",
    `do $check$
begin
  if exists (select 1 from auth.users where encrypted_password like '$2%'
               and extensions.crypt(${q(SEED_PASSWORD)}, encrypted_password) = encrypted_password) then
    raise exception 'staging-seed: an account still has the seed password';
  end if;
  if exists (select 1 from auth.users where raw_user_meta_data ->> 'account_type' = 'student'
               and coalesce(encrypted_password, '') <> '') then
    raise exception 'staging-seed: a student account still has a password';
  end if;
end $check$;`,
    'commit;',
    `select (select count(*) from public.students) as students,
       (select count(*) from public.staff_accounts) as staff,
       (select count(*) from public.support_requests) as requests,
       (select count(*) from public.crisis_events) as crisis_events,
       (select count(*) from public.resources) as resources;`,
  ].join('\n\n');

  // ---- 4. Save the staff passwords first (only on this machine), then load ----
  writeFileSync(
    ACCOUNTS_FILE,
    JSON.stringify(
      {
        project: `${STAGING_NAME} (${STAGING_REF})`,
        sign_in: `${SITE}/staff/login`,
        note: 'Demo staff accounts for staging only. Register an authenticator on each right away. Never commit or share this file.',
        created_at: new Date().toISOString(),
        accounts: STAFF.map((s) => ({
          role: s.role,
          email: s.email,
          password: passwords.get(s.id),
        })),
      },
      null,
      2,
    ) + '\n',
    { mode: 0o600 },
  );
  let counts = null;
  try {
    [counts] = query(sql);
  } catch (e) {
    const why = String(e.stderr || e.message || '')
      .split('\n')
      .filter((l) => l.trim() && !/crypt\(/i.test(l))
      .slice(0, 6)
      .join('\n');
    // Was it saved? Ask the database instead of guessing: the answer can be lost after the commit.
    let saved;
    try {
      saved = Number(query(COUNT_SQL)[0]?.n) > 0;
    } catch {
      saved = undefined;
    }
    if (saved === false) {
      rmSync(ACCOUNTS_FILE, { force: true }); // nothing was saved, so these passwords were never used
      fail(`the load failed and was rolled back; nothing was saved.\n${why}`);
    }
    if (saved === undefined)
      fail(
        `the load's answer did not arrive, and the database could not be asked whether it was saved.\n${why}\n` +
          'Keep .staging-accounts.json: if the demo data is on hingaweb-staging, the staff passwords are in it. ' +
          'Look at Authentication > Users in the Supabase dashboard before you do anything else.',
      );
    console.log(`staging-seed: the load was saved, but its answer could not be read:\n${why}`);
  }

  console.log(`staging-seed: loaded onto ${STAGING_NAME} in one transaction.`);
  console.log(`  Demo records: ${demo.summary}`);
  if (counts)
    console.log(
      `  Now there: ${counts.students} students, ${counts.staff} staff accounts, ${counts.requests} support requests, ` +
        `${counts.crisis_events} crisis events, ${counts.resources} resources.`,
    );
  if (testers.length)
    console.log(
      `  Test students (consent in place; they sign in at ${SITE}/login with an emailed code): ` +
        testers.map((t) => `${t.meta.full_name} <${t.email}>`).join(', '),
    );
  console.log(
    '  Staff passwords: saved in .staging-accounts.json (git ignores it). Not shown here.',
  );

  // ---- 5. MFA check on the hosted database (read only) ----
  const asGuidance = (aal) =>
    query(
      `select set_config('role', 'authenticated', true),
       set_config('request.jwt.claims', ${q(JSON.stringify({ sub: GUIDANCE_ID, role: 'authenticated', aal }))}, true);
select current_user as runs_as, (select count(*) from public.support_queue) as requests,
       (select count(*) from public.crisis_channel) as crisis_events;`,
    )[0];
  let mfaOk = false;
  try {
    const pw = asGuidance('aal1');
    const totp = asGuidance('aal2');
    mfaOk =
      pw.runs_as === 'authenticated' &&
      Number(pw.requests) === 0 &&
      Number(pw.crisis_events) === 0 &&
      Number(totp.requests) > 0;
    console.log(
      `\nMFA check: with only the password, guidance sees ${pw.requests} requests and ${pw.crisis_events} crisis events; ` +
        `with the authenticator code, ${totp.requests} requests and ${totp.crisis_events} crisis events. ` +
        (mfaOk
          ? 'Staff data needs the authenticator code: OK.'
          : 'FAILED: staff data does not need the code.'),
    );
  } catch (e) {
    console.log(`\nMFA check: could not run (${String(e.stderr || e.message).trim()}).`);
  }

  console.log(`
REMINDER: register an authenticator on each demo staff account right away.
  1. Open ${SITE}/staff/login (once the staging site is up).
  2. Sign in as guidance.one@example.test with its password from .staging-accounts.json.
  3. Scan the code with an authenticator app and enter the 6-digit code.
  4. Do the same for admin.one@example.test.
  Until an account has its authenticator, whoever knows its password could register theirs.`);
  if (!mfaOk) process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
