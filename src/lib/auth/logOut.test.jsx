// Dec 2026 decision 4: log out ends on the next screen with no detour and no error. A student's
// journal is locked (journal_lock()) before Supabase Auth signs out; then the state clear and the
// move home happen together, so a protected screen's guard never acts on the sign-out first (it
// used to send the student to /login) and no screen renders without its account.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { createMockSupabase } from '../../test/mockSupabase.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { AuthProvider } = await import('./AuthProvider.jsx');
const { useAuth } = await import('./useAuth.js');
const { RequireStaff, RequireStudent } = await import('./guards.jsx');
const { StudentLayout } = await import('../../components/layout/StudentLayout.jsx');
const { StaffLayout } = await import('../../components/layout/StaffLayout.jsx');

/** Signed in as `account`. Like supabase-js, signOut() tells the listeners before it returns. */
function signedInAs(account, aal) {
  const c = createMockSupabase();
  const listeners = [];
  c.auth.getSession.mockResolvedValue({
    data: { session: { user: { id: 'u1', email: 'ana@example.test' } } },
  });
  c.auth.onAuthStateChange.mockImplementation((callback) => {
    listeners.push(callback);
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
  c.auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({
    data: { currentLevel: aal, nextLevel: aal },
    error: null,
  });
  c.rpc.mockImplementation(async (name) =>
    name === 'my_account' ? { data: account, error: null } : { data: null, error: null },
  );
  c.auth.signOut.mockImplementation(async () => {
    c.auth.getSession.mockResolvedValue({ data: { session: null } });
    for (const callback of listeners) await callback('SIGNED_OUT', null);
    return { error: null };
  });
  mock.client = c;
  return c;
}

/** Every path the app rendered, in order. */
let paths = [];
function Paths() {
  paths.push(useLocation().pathname);
  return null;
}

/** A screen that needs its account: it throws if it ever renders signed out. */
function OwnScreen() {
  const { session } = useAuth();
  if (!session) throw new Error('rendered without its account');
  return <p>signed in as {session.user.email}</p>;
}

function renderApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Paths />
        <Routes>
          <Route path="/" element={<p>home page</p>} />
          <Route path="/login" element={<p>student log in page</p>} />
          <Route path="/staff/login" element={<p>staff sign in page</p>} />
          <Route element={<RequireStudent tier2 />}>
            <Route element={<StudentLayout />}>
              <Route path="/journal" element={<OwnScreen />} />
            </Route>
          </Route>
          <Route element={<RequireStaff role="guidance" />}>
            <Route element={<StaffLayout />}>
              <Route path="/staff/queue" element={<OwnScreen />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

const callOrder = (fn, i = 0) => fn.mock.invocationCallOrder[i];

beforeEach(() => {
  paths = [];
});

describe('Log out (Dec 2026 decision 4)', () => {
  it('a student on a protected screen lands on the home page, never on /login', async () => {
    const c = signedInAs({ kind: 'student', tier2: true }, 'aal1');
    const user = userEvent.setup();
    renderApp('/journal');
    await screen.findByText('signed in as ana@example.test');

    await user.click(screen.getByRole('button', { name: 'Account' }));
    await user.click(screen.getByRole('menuitem', { name: 'Log out' }));

    expect(await screen.findByText('home page')).toBeVisible();
    expect(paths).not.toContain('/login');
    expect(paths.at(-1)).toBe('/');
    // journal_lock() first, while the session can still call it; then Supabase Auth signs out.
    const lock = c.rpc.mock.calls.findIndex(([name]) => name === 'journal_lock');
    expect(lock).toBeGreaterThanOrEqual(0);
    expect(callOrder(c.rpc, lock)).toBeLessThan(callOrder(c.auth.signOut));
    expect(c.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('staff land on the staff sign in page, with no journal_lock() call', async () => {
    const c = signedInAs({ kind: 'guidance', is_active: true }, 'aal2');
    const user = userEvent.setup();
    renderApp('/staff/queue');
    await screen.findByText('signed in as ana@example.test');

    await user.click(screen.getByRole('button', { name: 'Account' }));
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));

    expect(await screen.findByText('staff sign in page')).toBeVisible();
    expect(paths.at(-1)).toBe('/staff/login');
    expect(c.rpc.mock.calls.map(([name]) => name)).not.toContain('journal_lock');
    expect(c.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('a sign-out from elsewhere (another tab) still clears the state through the listener', async () => {
    const c = signedInAs({ kind: 'student', tier2: true }, 'aal1');
    renderApp('/journal');
    await screen.findByText('signed in as ana@example.test');
    // Another tab signs out: supabase-js reports SIGNED_OUT here without our signOut() running.
    c.auth.getSession.mockResolvedValue({ data: { session: null } });
    const [listener] = c.auth.onAuthStateChange.mock.calls.map(([callback]) => callback);
    listener('SIGNED_OUT', null);
    expect(await screen.findByText('student log in page')).toBeVisible();
  });
});
