// Phase 12 · the journal (1.3.2.6). Dec 2026 Phase 2 (decision 3): it asks for a code of its own,
// even right after log in, and opens only for the tab that holds the key journal_unlock() returned.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { renderWithAuth, fakeAuth, STUDENT_T2 } from '../../test/renderWithAuth.jsx';
import { createMockSupabase } from '../../test/mockSupabase.js';
import { markCodeSent, resetCodeCooldowns } from '../auth/codeCooldown.js';
import { clearJournalKey, getJournalKey, setJournalKey } from '../../lib/journalKey.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { JournalPage } = await import('./JournalPage.jsx');

const KEY = 'k'.repeat(64);
const LOCKED = { data: null, error: { code: '28000', message: 'journal_locked' } };
function open(entries, minutesLeft = 10) {
  return {
    data: {
      unlocked_until: new Date(Date.now() + minutesLeft * 60_000).toISOString(),
      entries,
    },
    error: null,
  };
}
const ENTRIES = [
  { id: 'e2', created_at: '2026-12-05T01:00:00Z', note: 'A calmer day.\nSlept well.' },
  { id: 'e1', created_at: '2026-12-01T01:00:00Z', note: 'Exams all week.' },
];

/**
 * Answers each RPC the way the database does: a 7-minute window (any number would do; the copy
 * must show what the database says), and my_journal() opens only for KEY. Tests replace one answer.
 */
function database(overrides = {}) {
  const answers = {
    journal_unlock_minutes: async () => ({ data: 7, error: null }),
    journal_request_code: async () => ({ data: null, error: null }),
    journal_unlock: async () => ({
      data: { key: KEY, unlocked_until: new Date(Date.now() + 7 * 60_000).toISOString() },
      error: null,
    }),
    my_journal: async ({ p_key }) => (p_key === KEY ? open(ENTRIES, 7) : LOCKED),
    ...overrides,
  };
  mock.client.rpc.mockImplementation((name, args) => answers[name](args ?? {}));
}
const rpcNames = () => mock.client.rpc.mock.calls.map(([name]) => name);
const callOrder = (fn, i = 0) => fn.mock.invocationCallOrder[i];

function renderJournal() {
  const auth = fakeAuth({ account: STUDENT_T2 });
  auth.session = { user: { email: 'ana@example.test' } };
  return renderWithAuth(<Route path="/journal" element={<JournalPage />} />, {
    path: '/journal',
    auth,
  });
}

async function sendAndEnterCode(code = '042757') {
  await userEvent.click(await screen.findByRole('button', { name: 'Send me a code' }));
  await userEvent.type(await screen.findByLabelText('6-digit code'), code);
  await userEvent.click(screen.getByRole('button', { name: 'Open my journal' }));
}

describe('JournalPage', () => {
  beforeEach(() => {
    mock.client = createMockSupabase();
    database();
    resetCodeCooldowns();
    clearJournalKey();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('a tab without a key is locked, and the window it shows comes from the database', async () => {
    renderJournal();
    expect(
      await screen.findByRole('heading', { name: 'Your journal is locked' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Your journal asks for a code of its own, even right after you log in. We send it to ana@example.test, and your journal then stays open in this tab for 7 minutes.',
      ),
    ).toBeInTheDocument();
    expect(rpcNames()).toEqual(['journal_unlock_minutes']); // no key, so no my_journal() call
  });

  it('asks for its own code: records the request, sends the code, and opens with the key', async () => {
    renderJournal();
    await sendAndEnterCode('042757');
    expect(await screen.findByText('Exams all week.')).toBeInTheDocument();
    // The request is recorded before the code is sent...
    expect(mock.client.rpc).toHaveBeenCalledWith('journal_request_code');
    const request = rpcNames().indexOf('journal_request_code');
    expect(mock.client.rpc.mock.invocationCallOrder[request]).toBeLessThan(
      callOrder(mock.client.auth.signInWithOtp),
    );
    expect(mock.client.auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'ana@example.test',
      options: { shouldCreateUser: false },
    });
    // ...then the code is checked, journal_unlock() gives this tab its key, and the key opens it
    expect(mock.client.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'ana@example.test',
      token: '042757',
      type: 'email',
    });
    const unlock = rpcNames().indexOf('journal_unlock');
    expect(callOrder(mock.client.auth.verifyOtp)).toBeLessThan(
      mock.client.rpc.mock.invocationCallOrder[unlock],
    );
    expect(mock.client.rpc).toHaveBeenLastCalledWith('my_journal', { p_key: KEY });
    expect(getJournalKey()).toBe(KEY);
  });

  it('shows the notes, newest first, while this tab holds the key', async () => {
    setJournalKey(KEY);
    renderJournal();
    expect(screen.getByRole('heading', { level: 1, name: 'My journal' })).toBeInTheDocument();
    const notes = await screen.findAllByRole('article');
    expect(notes).toHaveLength(2);
    expect(notes[0]).toHaveTextContent('A calmer day.');
    expect(notes[1]).toHaveTextContent('Exams all week.');
    expect(
      screen.getByRole('heading', { name: 'Note from 5 Dec 2026, 9:00 AM' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /^Open in this tab until .*\. It locks again after that, or when you close the tab or log out\.$/,
      ),
    ).toBeInTheDocument();
    expect(mock.client.rpc).toHaveBeenCalledWith('my_journal', { p_key: KEY });
  });

  it('shows an empty state when there are no notes yet', async () => {
    setJournalKey(KEY);
    database({ my_journal: async () => open([]) });
    renderJournal();
    expect(await screen.findByText('No notes yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start a check-in' })).toHaveAttribute(
      'href',
      '/check-in',
    );
  });

  it('opened within a minute of the log-in code, it counts down instead of an error', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    markCodeSent('ana@example.test'); // the log-in code, sent moments ago
    renderJournal();
    expect(
      await screen.findByRole('heading', { name: 'Your journal is locked' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'We can send one code a minute, and the last one went out less than a minute ago. Ask for your journal code when the timer ends.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Send me a code in \d+ seconds$/ })).toBeDisabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(rpcNames()).not.toContain('journal_request_code');
    expect(mock.client.auth.signInWithOtp).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.queryByText(/^We can send one code a minute/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Send me a code' }));
    expect(rpcNames()).toContain('journal_request_code');
    expect(mock.client.auth.signInWithOtp).toHaveBeenCalledTimes(1);
    expect(await screen.findByLabelText('6-digit code')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Send a new code in \d+ seconds$/ })).toBeDisabled();
  });

  it('Supabase Auth\'s "wait" answer shows the count on the button, not an error', async () => {
    mock.client.auth.signInWithOtp.mockResolvedValue({
      data: {},
      error: {
        status: 429,
        code: 'over_email_send_rate_limit',
        message: 'For security purposes, you can only request this after 30 seconds.',
      },
    });
    renderJournal();
    await userEvent.click(await screen.findByRole('button', { name: 'Send me a code' }));
    expect(
      await screen.findByRole('button', { name: /^Send me a code in \d+ seconds$/ }),
    ).toBeDisabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('6-digit code')).not.toBeInTheDocument();
  });

  it('"Send a new code" asks again, so the newer code is the one that counts', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderJournal();
    await userEvent.click(await screen.findByRole('button', { name: 'Send me a code' }));
    await screen.findByLabelText('6-digit code');
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    expect(rpcNames().filter((n) => n === 'journal_request_code')).toHaveLength(2);
    expect(mock.client.auth.signInWithOtp).toHaveBeenCalledTimes(2);
  });

  it('a wrong code keeps it locked with a plain message', async () => {
    mock.client.auth.verifyOtp.mockResolvedValue({ data: {}, error: { code: 'otp_expired' } });
    renderJournal();
    await sendAndEnterCode('000000');
    expect(
      await screen.findByText(
        'That code is wrong or has expired. Check the newest email, or send a new code.',
      ),
    ).toBeInTheDocument();
    expect(rpcNames()).not.toContain('journal_unlock');
    expect(getJournalKey()).toBeNull();
  });

  it('a code the database will not accept (from before the request) keeps it locked', async () => {
    database({
      journal_unlock: async () => ({
        data: null,
        error: { code: '28000', message: 'journal_code_required' },
      }),
    });
    renderJournal();
    await sendAndEnterCode();
    expect(
      await screen.findByText(
        'That code cannot open your journal. Ask for a new code, then enter it here.',
      ),
    ).toBeInTheDocument();
    expect(rpcNames()).not.toContain('my_journal');
    expect(getJournalKey()).toBeNull();
  });

  it('locks again when the window ends, and forgets the key', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setJournalKey(KEY);
    database({ my_journal: async ({ p_key }) => (p_key === KEY ? open(ENTRIES, 1) : LOCKED) });
    renderJournal();
    expect(await screen.findByText('Exams all week.')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(61_000);
    });
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Your journal is locked' })).toBeInTheDocument(),
    );
    expect(screen.queryByText('Exams all week.')).not.toBeInTheDocument();
    expect(getJournalKey()).toBeNull();
  });

  it('a key the database refuses (another tab opened it since) is dropped, and the screen locks', async () => {
    setJournalKey('an-older-key');
    renderJournal();
    expect(
      await screen.findByRole('heading', { name: 'Your journal is locked' }),
    ).toBeInTheDocument();
    expect(getJournalKey()).toBeNull();
  });

  it('shows the error state with a retry for any other failure', async () => {
    setJournalKey(KEY);
    database({
      my_journal: vi
        .fn()
        .mockResolvedValueOnce({ data: null, error: { code: '500' } })
        .mockResolvedValueOnce(open(ENTRIES)),
    });
    renderJournal();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Exams all week.')).toBeInTheDocument();
  });
});
