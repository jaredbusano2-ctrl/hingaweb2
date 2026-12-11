import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { renderWithAuth, fakeAuth, GUIDANCE } from '../../test/renderWithAuth.jsx';
import { createMockSupabase } from '../../test/mockSupabase.js';
import { resetCodeCooldowns } from './codeCooldown.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { RegisterPage } = await import('./RegisterPage.jsx');

const NEW_STUDENT = { kind: 'student', assent: 'none', tier2: false };
const METADATA = {
  account_type: 'student',
  full_name: 'Ana Reyes',
  grade_level: 12,
  section: 'HUMSS-A',
  class_adviser: 'Mr. Ramon Cruz',
};

async function fillAndSend() {
  await userEvent.type(screen.getByLabelText('Full name'), 'Ana Reyes');
  await userEvent.type(screen.getByLabelText('School email address'), 'Ana@Example.test');
  await userEvent.selectOptions(screen.getByLabelText('Grade level'), '12');
  await userEvent.type(screen.getByLabelText('Section'), 'HUMSS-A');
  await userEvent.type(screen.getByLabelText('Class adviser'), 'Mr. Ramon Cruz');
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
}

describe('RegisterPage (Fig 8, 2.1.5.1.1, D-01; Phase 12 emailed code)', () => {
  beforeEach(() => {
    mock.client = createMockSupabase();
    resetCodeCooldowns();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows every field, including section and class adviser, and no password', () => {
    renderWithAuth(<Route path="/register" element={<RegisterPage />} />, { path: '/register' });
    for (const label of [
      'Full name',
      'School email address',
      'Grade level',
      'Section',
      'Class adviser',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    expect(screen.getByText('Step 1 of 2 · Student Registration')).toBeInTheDocument();
    expect(
      screen.getByText(
        'We will email you a 6-digit code to confirm the address. No password needed.',
      ),
    ).toBeInTheDocument();
  });

  it('stops each field at the data dictionary size (Table 20; Dec 2026)', () => {
    renderWithAuth(<Route path="/register" element={<RegisterPage />} />, { path: '/register' });
    expect(screen.getByLabelText('Full name')).toHaveAttribute('maxLength', '120');
    expect(screen.getByLabelText('School email address')).toHaveAttribute('maxLength', '254');
    expect(screen.getByLabelText('Section')).toHaveAttribute('maxLength', '60');
    expect(screen.getByLabelText('Class adviser')).toHaveAttribute('maxLength', '120');
  });

  it('blocks submission and explains each missing field', async () => {
    renderWithAuth(<Route path="/register" element={<RegisterPage />} />, { path: '/register' });
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Enter your full name.')).toBeInTheDocument();
    expect(screen.getByText('Choose your grade level.')).toBeInTheDocument();
    expect(mock.client.auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it('sends a code with exactly the student metadata the database trigger reads, then signs in', async () => {
    mock.client.rpc.mockResolvedValue({ data: NEW_STUDENT, error: null });
    const auth = fakeAuth();
    auth.refresh = vi.fn(async () => ({ account: NEW_STUDENT, aal: null }));
    renderWithAuth(<Route path="/register" element={<RegisterPage />} />, {
      path: '/register',
      auth,
    });
    await fillAndSend();
    expect(mock.client.auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'ana@example.test',
      options: { shouldCreateUser: true, data: METADATA },
    });
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(
      screen.getByText('We sent a 6-digit code to ana@example.test. It works for 10 minutes.'),
    ).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('6-digit code'), '042757');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm my email' }));
    expect(mock.client.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'ana@example.test',
      token: '042757',
      type: 'email',
    });
    // A new account goes to the walkthrough (assent) first
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/welcome'));
    expect(auth.setAuthBusy).toHaveBeenLastCalledWith(false);
    // Types about 80 characters key by key (~3.5 s here); the 5 s default timed out under load.
  }, 15000);

  it('"Send a new code" waits out the minute, then sends the same metadata again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderWithAuth(<Route path="/register" element={<RegisterPage />} />, { path: '/register' });
    await fillAndSend();
    // Dec 2026 Phase 2: Supabase Auth sends one code a minute, so the button counts down first
    expect(
      await screen.findByRole('button', { name: /^Send a new code in \d+ seconds$/ }),
    ).toBeDisabled();
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    expect(mock.client.auth.signInWithOtp).toHaveBeenCalledTimes(2);
    expect(mock.client.auth.signInWithOtp).toHaveBeenLastCalledWith({
      email: 'ana@example.test',
      options: { shouldCreateUser: true, data: METADATA },
    });
    expect(
      await screen.findByText('A new code is on its way. Use the newest one.'),
    ).toBeInTheDocument();
  }, 15000);

  it('a staff address is signed out again and sent to the staff portal', async () => {
    mock.client.rpc.mockResolvedValue({ data: GUIDANCE, error: null });
    const { auth } = renderWithAuth(<Route path="/register" element={<RegisterPage />} />, {
      path: '/register',
    });
    await fillAndSend();
    await userEvent.type(await screen.findByLabelText('6-digit code'), '042757');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm my email' }));
    expect(await screen.findByText(/This is the student log in\./)).toBeInTheDocument();
    expect(auth.signOut).toHaveBeenCalled();
  }, 15000);
});
