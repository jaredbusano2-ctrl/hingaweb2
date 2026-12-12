import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import {
  copyCounts,
  countSql,
  createdRoles,
  loadSql,
  publicTables,
  quoted,
  scrub,
} from './restore-local.js';

const DATA = [
  'SET session_replication_role = replica;',
  'COPY "auth"."users" ("id", "email") FROM stdin;',
  'a1\tone@example.test',
  'a2\ttwo@example.test',
  '\\.',
  '',
  'COPY "public"."journal_unlocks" ("student_id") FROM stdin;',
  '\\.',
  'COPY public.students (id) FROM stdin;\r',
  'a1\r',
  '\\.\r',
  'RESET ALL;',
].join('\n');

describe('scripts/restore-local.js (restore test, 2.1.6.4.3)', () => {
  it('counts the rows of every COPY block, empty ones and CRLF included', () => {
    expect([...copyCounts(DATA)]).toEqual([
      ['auth.users', 2],
      ['public.journal_unlocks', 0],
      ['public.students', 1],
    ]);
  });

  it('refuses a data.sql cut off inside a COPY block', () => {
    expect(() => copyCounts('COPY "auth"."users" ("id") FROM stdin;\na1\n')).toThrow(/damaged/);
  });

  it('lists the public tables a schema dump creates, and the roles a roles dump creates', () => {
    const schema = [
      'CREATE TABLE IF NOT EXISTS "public"."students" (',
      'CREATE TABLE IF NOT EXISTS "auth"."users" (',
      'CREATE TABLE public.checkins (',
    ].join('\n');
    expect(publicTables(schema)).toEqual(['checkins', 'students']);
    expect(createdRoles('ALTER ROLE "anon" SET "statement_timeout" TO \'3s\';')).toBe(0);
    expect(createdRoles('CREATE ROLE "reporting";\nCREATE ROLE "x";')).toBe(2);
  });

  it('empties exactly the tables it loads, with triggers off, before the data', () => {
    const sql = loadSql('COPY ...', ['auth.users', 'public.students']);
    expect(sql.split('\n').slice(0, 2)).toEqual([
      'SET session_replication_role = replica;',
      'TRUNCATE "auth"."users", "public"."students";',
    ]);
    expect(sql.endsWith('COPY ...')).toBe(true);
    expect(quoted('public.a"b')).toBe('"public"."a""b"');
  });

  it('counts every table in one query', () => {
    expect(countSql(['auth.users', 'public.students'])).toBe(
      `select 'auth.users', count(*) from "auth"."users"\nunion all\n` +
        `select 'public.students', count(*) from "public"."students";`,
    );
  });

  it('drops row contents from psql errors', () => {
    const err = [
      'psql:<stdin>:12: ERROR:  duplicate key value violates unique constraint "users_pkey"',
      'DETAIL:  Key (id)=(a1) already exists.',
      'CONTEXT:  COPY users, line 1: "a1\tone@example.test"',
    ].join('\n');
    expect(scrub(err)).toBe(
      'psql:<stdin>:12: ERROR:  duplicate key value violates unique constraint "users_pkey"\n' +
        'CONTEXT:  COPY users, line 1',
    );
  });

  it('will not touch the database without --yes', () => {
    let out = '';
    try {
      execFileSync(process.execPath, ['scripts/restore-local.js', 'missing.hwbak'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      out = e.stderr;
    }
    expect(out).toMatch(/replaces everything in the LOCAL database.*--yes/);
  });
});
