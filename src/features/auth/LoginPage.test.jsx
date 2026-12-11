import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { renderWithAuth, fakeAuth, STUDENT_T2, GUIDANCE } from '../../test/renderWithAuth.jsx';
import { createMockSupabase } from '../../test/mockSupabase.js';
import { resetCodeCooldowns } from './codeCooldown.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { LoginPage } = await import('./LoginPage.jsx');

async function sendCode(email = 'ana@example.test') {
  await userEvent.type(screen.getByLabelText('School email address'), email);
  await userEvent.click(screen.getByRole('button', { name: 'Send me a code' }));
}

async function enterCode(code = '042757') {
  await userEvent.type(await screen.findByLabelText('6-digit code'), code);
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('LoginPage (Fig 9; Phase 12 emailed code)', () => {
  beforeEach(() => {
    mock.client = createMockSupabase();
    resetCodeCooldowns();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the Fig 9 copy, asks for the email only, and has no password reset', () => {
    renderWithAuth(<Route path="/login" element={<LoginPage />} />, { path: '/login' });
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(
      screen.getByText('Take a slow breath. Your thoughts remain your own.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('We will email you a 6-digit code. No password needed.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /forgot/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/register',
    );
  });

  it('sends a log-in code that never creates an account', async () => {
    renderWithAuth(<Route path="/login" element={<LoginPage />} />, { path: '/login' });
    await sendCode('Ana@Example.test');
    expect(mock.client.auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'ana@example.test',
      options: { shouldCreateUser: false },
    });
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(
      screen.getByText('We sent a 6-digit code to ana@example.test. It works for 10 minutes.'),
    ).toBeInTheDocument();
  });

  it('answers the same for an address with no account (no account enumeration)', async () => {
    mock.client.auth.signInWithOtp.mockResolvedValue({
      data: {},
      error: { code: 'otp_disabled', status: 422, message: 'Signups not allowed for otp' },
    });
    renderWithAuth(<Route path="/login" element={<LoginPage />} />, { path: '/login' });
    await sendCode('nobody@example.test');
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('signs a Tier 2 student in with the code and goes to the check-in', async () => {
    mock.client.rpc.mockResolvedValue({ data: STUDENT_T2, error: null });
    const auth = fakeAuth();
    auth.refresh = vi.fn(async () => ({ account: STUDENT_T2, aal: null }));
    renderWithAuth(<Route path="/login" element={<LoginPage />} />, { path: '/login', auth });
    await sendCode();
    await enterCode('042757');
    expect(mock.client.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'ana@example.test',
      token: '042757',
      type: 'email',
    });
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/check-in'));
    expect(auth.setAuthBusy).toHaveBeenCalledWith(true);
    expect(auth.setAuthBusy).toHaveBeenLastCalledWith(false);
  });

  it('refuses a staff account and points to the staff portal', async () => {
    mock.client.rpc.mockResolvedValue({ data: GUIDANCE, error: null });
    const { auth } = renderWithAuth(<Route path="/login" element={<LoginPage />} />, {
      path: '/login',
    });
    await sendCode('guidance.one@example.test');
    await enterCode();
    expect(await screen.findByText(/This is the student log in\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the staff portal' })).toHaveAttribute(
      'href',
      '/staff/login',
    );
    expect(auth.signOut).toHaveBeenCalled();
  });

  it('keeps the guards paused until the staff session is signed out', async () => {
    mock.client.rpc.mockResolvedValue({ data: GUIDANCE, error: null });
    const order = [];
    const auth = fakeAuth();
    auth.signOut = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 20));
      order.push('signedOut');
    });
    auth.setAuthBusy = vi.fn((busy) => order.push(`busy:${busy}`));
    renderWithAuth(<Route path="/login" element={<LoginPage />} />, { path: '/login', auth });
    await sendCode('guidance.one@example.test');
    await enterCode();
    expect(await screen.findByText(/This is the student log in\./)).toBeInTheDocument();
    expect(order).toEqual(['busy:true', 'signedOut', 'busy:false']);
  });

  it('shows a plain message for a wrong or expired code', async () => {
    mock.client.auth.verifyOtp.mockResolvedValue({
      data: {},
      error: { code: 'otp_expired', status: 403 },
    });
    renderWithAuth(<Route path="/login" element={<LoginPage />} />, { path: '/login' });
    await sendCode();
    await enterCode('000000');
    expect(
      await screen.findByText(
        'That code is wrong or has expired. Check the newest email, or send a new code.',
      ),
    ).toBeInTheDocument();
    expect(mock.client.rpc).not.toHaveBeenCalled();
  });

  it('"Send a new code" counts down a minute, then sends one (Dec 2026 Phase 2)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderWithAuth(<Route path="/login" element={<LoginPage />} />, { path: '/login' });
    await sendCode();
    expect(
      await screen.findByRole('button', { name: /^Send a new code in \d+ seconds$/ }),
    ).toBeDisabled();
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    expect(mock.client.auth.signInWithOtp).toHaveBeenCalledTimes(2);
    expect(
      await screen.findByText('A new code is on its way. Use the newest one.'),
    ).toBeInTheDocument();
    // ...and the minute starts again
    expect(screen.getByRole('button', { name: /^Send a new code in \d+ seconds$/ })).toBeDisabled();
  });

  it('a code sent less than a minute ago (before a reload) opens the code step with the count, not an error', async () => {
    mock.client.auth.signInWithOtp.mockResolvedValue({
      data: {},
      error: {
        status: 429,
        code: 'over_email_send_rate_limit',
        message: 'For security purposes, you can only request this after 42 seconds.',
      },
    });
    renderWithAuth(<Route path="/login" element={<LoginPage />} />, { path: '/login' });
    await sendCode();
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const resend = screen.getByRole('button', { name: /^Send a new code in \d+ seconds$/ });
    expect(resend).toBeDisabled();
    // counted from Supabase Auth's 42 seconds, not a fresh minute
    expect(Number(resend.textContent.match(/\d+/)[0])).toBeLessThanOrEqual(42);
  });

  it('"Use a different email" goes back to the first step', async () => {
    renderWithAuth(<Route path="/login" element={<LoginPage />} />, { path: '/login' });
    await sendCode();
    await userEvent.click(await screen.findByRole('button', { name: 'Use a different email' }));
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });
});
