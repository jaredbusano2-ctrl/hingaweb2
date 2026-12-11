// Phase 12 emailed codes. Dec 2026 Phase 2: each code starts the one-minute count, and Supabase
// Auth's "wait N seconds" answer becomes the count instead of an error.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMockSupabase } from '../../test/mockSupabase.js';
import { CODE_TOO_SOON, resetCodeCooldowns, secondsUntilResend } from './codeCooldown.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { sendLoginCode, sendSignupCode } = await import('./emailCode.js');

// What Supabase Auth answers when a code went to the address less than a minute ago
const WAIT_42 = {
  data: {},
  error: {
    status: 429,
    code: 'over_email_send_rate_limit',
    message: 'For security purposes, you can only request this after 42 seconds.',
  },
};

describe('emailCode (Dec 2026 Phase 2: one code a minute)', () => {
  beforeEach(() => {
    mock.client = createMockSupabase();
    resetCodeCooldowns();
  });
  afterEach(() => resetCodeCooldowns());

  it('a log-in code starts the minute', async () => {
    expect(await sendLoginCode('ana@example.test')).toBeNull();
    expect(secondsUntilResend('ana@example.test')).toBe(60);
  });

  it('an address with no account gets the same count (no account enumeration)', async () => {
    mock.client.auth.signInWithOtp.mockResolvedValue({
      data: {},
      error: { code: 'otp_disabled', status: 422 },
    });
    expect(await sendLoginCode('nobody@example.test')).toBeNull();
    expect(secondsUntilResend('nobody@example.test')).toBe(60);
  });

  it('a sign-up code starts the minute', async () => {
    expect(await sendSignupCode('ana@example.test', { account_type: 'student' })).toBeNull();
    expect(secondsUntilResend('ana@example.test')).toBe(60);
  });

  it('"wait 42 seconds" from Supabase Auth starts the count at 42, with no error', async () => {
    mock.client.auth.signInWithOtp.mockResolvedValue(WAIT_42);
    expect(await sendLoginCode('ana@example.test')).toBe(CODE_TOO_SOON);
    expect(secondsUntilResend('ana@example.test')).toBe(42);
    resetCodeCooldowns();
    expect(await sendSignupCode('ana@example.test', {})).toBe(CODE_TOO_SOON);
    expect(secondsUntilResend('ana@example.test')).toBe(42);
  });

  it('the hourly limit (429 without the seconds) keeps "Too many attempts" and starts no count', async () => {
    mock.client.auth.signInWithOtp.mockResolvedValue({
      data: {},
      error: {
        status: 429,
        code: 'over_email_send_rate_limit',
        message: 'email rate limit exceeded',
      },
    });
    expect(await sendLoginCode('ana@example.test')).toBe('auth.errors.rateLimited');
    expect(secondsUntilResend('ana@example.test')).toBe(0);
  });

  it('any other failure starts no count', async () => {
    mock.client.auth.signInWithOtp.mockResolvedValue({
      data: {},
      error: { status: 500, code: 'unexpected_failure' },
    });
    expect(await sendLoginCode('ana@example.test')).toBe('auth.errors.generic');
    expect(secondsUntilResend('ana@example.test')).toBe(0);
  });
});
