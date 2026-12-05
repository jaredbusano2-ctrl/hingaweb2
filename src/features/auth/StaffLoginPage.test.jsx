// Fig 19 · the staff portal keeps its password (Phase 12 changed only the student log in).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { renderWithAuth, fakeAuth, GUIDANCE, AAL1_FACTOR } from '../../test/renderWithAuth.jsx';
import { createMockSupabase } from '../../test/mockSupabase.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { StaffLoginPage } = await import('./StaffLoginPage.jsx');

describe('StaffLoginPage', () => {
  beforeEach(() => {
    mock.client = createMockSupabase();
  });

  it('signs in with the email and password, then goes to the second factor', async () => {
    mock.client.auth.signInWithPassword.mockResolvedValue({ error: null });
    mock.client.rpc.mockResolvedValue({ data: GUIDANCE, error: null });
    const auth = fakeAuth();
    auth.refresh = vi.fn(async () => ({ account: GUIDANCE, aal: AAL1_FACTOR }));
    renderWithAuth(<Route path="/staff/login" element={<StaffLoginPage />} />, {
      path: '/staff/login',
      auth,
    });
    await userEvent.type(screen.getByLabelText('Work email address'), 'guidance.one@example.test');
    await userEvent.type(screen.getByLabelText('Password'), 'LocalOnly-Pass-2026');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(mock.client.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'guidance.one@example.test',
      password: 'LocalOnly-Pass-2026',
    });
    expect(mock.client.auth.signInWithOtp).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/staff/verify'));
  });

  it('still asks for the password', async () => {
    renderWithAuth(<Route path="/staff/login" element={<StaffLoginPage />} />, {
      path: '/staff/login',
    });
    await userEvent.type(screen.getByLabelText('Work email address'), 'guidance.one@example.test');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(mock.client.auth.signInWithPassword).not.toHaveBeenCalled();
  });
});
