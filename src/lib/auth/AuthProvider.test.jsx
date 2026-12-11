// Dec 2026 Phase 2 (decision 3): a student's log-out locks the journal (journal_lock()) before
// Supabase Auth signs out, and a failed or slow lock never holds up the sign-out.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createMockSupabase } from '../../test/mockSupabase.js';
import { LOCK_TIMEOUT_MS, getJournalKey, setJournalKey } from '../journalKey.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { AuthProvider } = await import('./AuthProvider.jsx');
const { useAuth } = await import('./useAuth.js');

/** A signed-in session for an account of this kind; journal_lock() answers with `lock`. */
function signedInAs(kind, lock = async () => ({ data: null, error: null })) {
  mock.client = createMockSupabase();
  mock.client.auth.getSession.mockResolvedValue({
    data: { session: { user: { email: 'ana@example.test' } } },
  });
  mock.client.auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({
    data: { currentLevel: 'aal1', nextLevel: 'aal1' },
    error: null,
  });
  mock.client.rpc.mockImplementation((name) =>
    name === 'my_account' ? Promise.resolve({ data: { kind }, error: null }) : lock(),
  );
}

async function renderSignedIn(kind) {
  const view = renderHook(() => useAuth(), { wrapper: AuthProvider });
  await waitFor(() => expect(view.result.current.account.kind).toBe(kind));
  return view.result;
}

const rpcNames = () => mock.client.rpc.mock.calls.map(([name]) => name);

describe('AuthProvider signOut', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("a student's log-out calls journal_lock() before Supabase Auth signs out", async () => {
    signedInAs('student');
    setJournalKey('k'.repeat(64));
    const auth = await renderSignedIn('student');
    await act(() => auth.current.signOut());
    const lock = rpcNames().indexOf('journal_lock');
    expect(lock).toBeGreaterThan(-1);
    expect(mock.client.rpc.mock.invocationCallOrder[lock]).toBeLessThan(
      mock.client.auth.signOut.mock.invocationCallOrder[0],
    );
    expect(mock.client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(getJournalKey()).toBeNull(); // this tab forgets the key too
    expect(auth.current.session).toBeNull();
    expect(auth.current.account.kind).toBe('anonymous');
  });

  it('a journal_lock() that fails to reach the server does not stop the sign-out', async () => {
    signedInAs('student', () => Promise.reject(new TypeError('Failed to fetch')));
    const auth = await renderSignedIn('student');
    await act(() => auth.current.signOut());
    expect(rpcNames()).toContain('journal_lock');
    expect(mock.client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(auth.current.session).toBeNull();
  });

  it('an error answer from journal_lock() does not stop it either', async () => {
    signedInAs('student', async () => ({ data: null, error: { code: '500', message: 'down' } }));
    const auth = await renderSignedIn('student');
    await act(() => auth.current.signOut());
    expect(mock.client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(auth.current.session).toBeNull();
  });

  it('a journal_lock() that never answers holds the sign-out up for LOCK_TIMEOUT_MS at most', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    signedInAs('student', () => new Promise(() => {}));
    const auth = await renderSignedIn('student');
    let signingOut;
    act(() => {
      signingOut = auth.current.signOut();
    });
    expect(mock.client.auth.signOut).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(LOCK_TIMEOUT_MS);
      await signingOut;
    });
    expect(mock.client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(auth.current.session).toBeNull();
  });

  it('a staff sign-out does not call journal_lock()', async () => {
    signedInAs('guidance');
    const auth = await renderSignedIn('guidance');
    await act(() => auth.current.signOut());
    expect(rpcNames()).not.toContain('journal_lock');
    expect(mock.client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});
