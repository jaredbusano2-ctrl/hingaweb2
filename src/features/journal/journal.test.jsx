// Phase 12 · the journal (1.3.2.6): notes show only after a fresh emailed code.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { renderWithAuth, fakeAuth, STUDENT_T2 } from '../../test/renderWithAuth.jsx';
import { createMockSupabase } from '../../test/mockSupabase.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { JournalPage } = await import('./JournalPage.jsx');

const LOCKED = { data: null, error: { code: '28000', message: 'fresh_code_required' } };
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

function renderJournal() {
  const auth = fakeAuth({ account: STUDENT_T2 });
  auth.session = { user: { email: 'ana@example.test' } };
  return renderWithAuth(<Route path="/journal" element={<JournalPage />} />, {
    path: '/journal',
    auth,
  });
}

describe('JournalPage', () => {
  beforeEach(() => {
    mock.client = createMockSupabase();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the notes, newest first, while the code is fresh', async () => {
    mock.client.rpc.mockResolvedValue(open(ENTRIES));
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
      screen.getByText(/^Open until .*After that, it asks for a new code\.$/),
    ).toBeInTheDocument();
    expect(mock.client.rpc).toHaveBeenCalledWith('my_journal');
  });

  it('shows an empty state when there are no notes yet', async () => {
    mock.client.rpc.mockResolvedValue(open([]));
    renderJournal();
    expect(await screen.findByText('No notes yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start a check-in' })).toHaveAttribute(
      'href',
      '/check-in',
    );
  });

  it('when locked, sends a code to the account email and opens after it is entered', async () => {
    mock.client.rpc.mockResolvedValueOnce(LOCKED).mockResolvedValueOnce(open(ENTRIES));
    renderJournal();
    expect(
      await screen.findByRole('heading', { name: 'Your journal is locked' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Exams all week.')).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'To read your notes, enter a code we send to ana@example.test. It stays open for 10 minutes.',
      ),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Send me a code' }));
    expect(mock.client.auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'ana@example.test',
      options: { shouldCreateUser: false },
    });
    await userEvent.type(await screen.findByLabelText('6-digit code'), '042757');
    await userEvent.click(screen.getByRole('button', { name: 'Open my journal' }));
    expect(mock.client.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'ana@example.test',
      token: '042757',
      type: 'email',
    });
    expect(await screen.findByText('Exams all week.')).toBeInTheDocument();
    expect(mock.client.rpc).toHaveBeenCalledTimes(2);
  });

  it('a wrong code keeps it locked with a plain message', async () => {
    mock.client.rpc.mockResolvedValue(LOCKED);
    mock.client.auth.verifyOtp.mockResolvedValue({ data: {}, error: { code: 'otp_expired' } });
    renderJournal();
    await userEvent.click(await screen.findByRole('button', { name: 'Send me a code' }));
    await userEvent.type(await screen.findByLabelText('6-digit code'), '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Open my journal' }));
    expect(
      await screen.findByText(
        'That code is wrong or has expired. Check the newest email, or send a new code.',
      ),
    ).toBeInTheDocument();
    expect(mock.client.rpc).toHaveBeenCalledTimes(1);
  });

  it('locks again when the 10 minutes are up', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mock.client.rpc.mockResolvedValue(open(ENTRIES, 1));
    renderJournal();
    expect(await screen.findByText('Exams all week.')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(61_000);
    });
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Your journal is locked' })).toBeInTheDocument(),
    );
    expect(screen.queryByText('Exams all week.')).not.toBeInTheDocument();
  });

  it('shows the error state with a retry for any other failure', async () => {
    mock.client.rpc
      .mockResolvedValueOnce({ data: null, error: { code: '500' } })
      .mockResolvedValueOnce(open(ENTRIES));
    renderJournal();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Exams all week.')).toBeInTheDocument();
  });
});
