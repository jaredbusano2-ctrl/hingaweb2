// Test helper: a fake Supabase client. Each test sets the return values it needs.
import { vi } from 'vitest';

/**
 * A chainable, awaitable fake query: supabase.from('x').select(...).eq(...).order(...) resolves to `result`.
 * Records every call in `calls` so tests can assert the exact query.
 */
export function queryResult(result) {
  const calls = [];
  const q = {
    calls,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  for (const m of [
    'select',
    'insert',
    'update',
    'delete',
    'eq',
    'neq',
    'not',
    'is',
    'in',
    'gte',
    'lte',
    'lt',
    'gt',
    'order',
    'limit',
    'single',
    'maybeSingle',
    'range',
  ]) {
    q[m] = (...args) => {
      calls.push([m, ...args]);
      return q;
    };
  }
  return q;
}

export function createMockSupabase() {
  return {
    // Resolves to an empty answer unless a test sets its own (the check-in page calls
    // my_support_requests when it opens; user request 2026-10-11).
    rpc: vi.fn(async () => ({ data: null, error: null })),
    from: vi.fn(),
    // Resolves to an empty answer unless a test sets its own (the saved check-in screen also asks
    // rank-resources for suggestions; ui-cbf-visible, 2026-10-13).
    functions: { invoke: vi.fn(async () => ({ data: null, error: null })) },
    channel: vi.fn(),
    removeChannel: vi.fn(),
    auth: {
      // Phase 12: students sign up and log in with an emailed code; staff keep a password
      signInWithOtp: vi.fn(async () => ({ data: {}, error: null })),
      verifyOtp: vi.fn(async () => ({ data: {}, error: null })),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(async () => ({ error: null })),
      updateUser: vi.fn(),
      getSession: vi.fn(async () => ({ data: { session: null } })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      mfa: {
        listFactors: vi.fn(),
        enroll: vi.fn(),
        unenroll: vi.fn(),
        challengeAndVerify: vi.fn(),
        getAuthenticatorAssuranceLevel: vi.fn(),
      },
    },
  };
}
