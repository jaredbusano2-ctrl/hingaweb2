// Dec 2026 Phase 2: the one-minute count between emailed codes (Supabase Auth sends one a minute).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  RESEND_COOLDOWN_SECONDS,
  countdownText,
  markCodeSent,
  resetCodeCooldowns,
  secondsUntilResend,
  useResendCountdown,
} from './codeCooldown.js';

describe('codeCooldown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetCodeCooldowns();
  });
  afterEach(() => {
    resetCodeCooldowns();
    vi.useRealTimers();
  });

  it('counts a minute down from each code, per address, in any letter case', () => {
    expect(RESEND_COOLDOWN_SECONDS).toBe(60);
    expect(secondsUntilResend('ana@example.test')).toBe(0);
    markCodeSent('Ana@Example.test');
    expect(secondsUntilResend('ana@example.test')).toBe(60);
    expect(secondsUntilResend('sam@example.test')).toBe(0);
    vi.advanceTimersByTime(15_000);
    expect(secondsUntilResend('ana@example.test')).toBe(45);
    vi.advanceTimersByTime(45_000);
    expect(secondsUntilResend('ana@example.test')).toBe(0);
    expect(vi.getTimerCount()).toBe(0); // the ticker stops once every count is done
  });

  it('counts from the seconds Supabase Auth gives', () => {
    markCodeSent('ana@example.test', 42);
    expect(secondsUntilResend('ana@example.test')).toBe(42);
  });

  it('a new code starts the minute again', () => {
    markCodeSent('ana@example.test');
    vi.advanceTimersByTime(60_000);
    markCodeSent('ana@example.test');
    expect(secondsUntilResend('ana@example.test')).toBe(60);
  });

  it('re-renders a screen as the count runs down', () => {
    const { result } = renderHook(() => useResendCountdown('ana@example.test'));
    expect(result.current).toBe(0);
    act(() => markCodeSent('ana@example.test'));
    expect(result.current).toBe(60);
    act(() => vi.advanceTimersByTime(59_000));
    expect(result.current).toBe(1);
    act(() => vi.advanceTimersByTime(1_000));
    expect(result.current).toBe(0);
  });

  it('says "1 second", and "N seconds" otherwise', () => {
    expect(countdownText('auth.code.resendIn', 1)).toBe('Send a new code in 1 second');
    expect(countdownText('auth.code.resendIn', 42)).toBe('Send a new code in 42 seconds');
    expect(countdownText('journal.locked.sendIn', 1)).toBe('Send me a code in 1 second');
    expect(countdownText('journal.locked.sendIn', 60)).toBe('Send me a code in 60 seconds');
  });
});
