// Phase 12 · the journal (1.3.2.6). The notes from the student's own check-ins. Owner-only; staff can
// never open it. Dec 2026 Phase 2 (decision 3): it asks for a code of its own, even right after log
// in. "Send me a code" records the request (journal_request_code()) and Supabase Auth emails a
// code; only a code entered after the request opens it. journal_unlock() then returns a key that
// this tab keeps in memory (lib/journalKey.js), and my_journal(key) returns the notes for
// journal_unlock_minutes(), the one place the window is set. Closing or reloading the tab, or
// logging out, locks it again.
import { useCallback, useEffect, useState } from 'react';
import { BookLock, Lock, NotebookPen } from 'lucide-react';
import { t } from '../../copy/index.js';
import { supabase } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth/useAuth.js';
import { clearJournalKey, getJournalKey, setJournalKey } from '../../lib/journalKey.js';
import { formatDateTime, formatTime } from '../../lib/format.js';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  LinkButton,
  Skeleton,
} from '../../components/ui/index.js';
import { FormMessage } from '../auth/AuthCard.jsx';
import { EmailCodeForm } from '../auth/EmailCodeForm.jsx';
import { sendLoginCode, verifyEmailCode } from '../auth/emailCode.js';
import { CODE_TOO_SOON, countdownText, useResendCountdown } from '../auth/codeCooldown.js';
import { usePageTitle } from '../../lib/usePageTitle.js';

/** The journal as a screen state: loading, locked (with the window in minutes), open, or error. */
function useJournal() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ attempt: -1, status: 'loading' });
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    (async () => {
      const key = getJournalKey();
      if (key) {
        const { data, error } = await supabase.rpc('my_journal', { p_key: key });
        if (!active) return;
        if (!error) {
          setState({ attempt, status: 'open', entries: data.entries, until: data.unlocked_until });
          return;
        }
        if (error.code !== '28000') {
          setState({ attempt, status: 'error' });
          return;
        }
        clearJournalKey(); // the window ended, or another tab has opened the journal since
      }
      // Locked. The lock screen says how long the journal stays open, as the database sets it.
      const { data: minutes, error } = await supabase.rpc('journal_unlock_minutes');
      if (!active) return;
      setState(error ? { attempt, status: 'error' } : { attempt, status: 'locked', minutes });
    })();
    return () => {
      active = false;
    };
  }, [attempt]);

  // When the window ends, the notes leave the screen (the database refuses them by then too).
  useEffect(() => {
    if (state.status !== 'open') return undefined;
    const left = new Date(state.until).getTime() - Date.now();
    const timer = setTimeout(
      () => {
        clearJournalKey();
        reload();
      },
      Math.max(left, 0),
    );
    return () => clearTimeout(timer);
  }, [state, reload]);

  return { ...(state.attempt === attempt ? state : { status: 'loading' }), reload };
}

/**
 * Records that the journal asked for a code (only a code entered after this can open it), then has
 * Supabase Auth email one to the account's own address. Returns a copy key on failure, or null.
 */
async function requestCode(email) {
  const { error } = await supabase.rpc('journal_request_code');
  if (error) return 'auth.errors.generic';
  return sendLoginCode(email);
}

export function JournalPage() {
  const { session } = useAuth();
  const journal = useJournal();
  usePageTitle(t('journal.title'));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <Chip className="self-start">
          <Lock aria-hidden="true" className="size-4" />
          {t('journal.chip')}
        </Chip>
        <h1 className="text-[28px] font-semibold leading-9 text-ink md:text-[32px] md:leading-10">
          {t('journal.title')}
        </h1>
        <p className="max-w-xl text-base text-ink-muted">{t('journal.lead')}</p>
      </header>
      <Body journal={journal} email={session.user.email} />
      <p className="text-center text-[13px] text-ink-muted">{t('journal.footer')}</p>
    </div>
  );
}

function Body({ journal, email }) {
  if (journal.status === 'loading') {
    return (
      <Card>
        <p className="sr-only">{t('common.loading')}</p>
        <Skeleton lines={4} />
      </Card>
    );
  }
  if (journal.status === 'error') return <ErrorState onRetry={journal.reload} />;
  if (journal.status === 'locked') {
    return <Locked email={email} minutes={journal.minutes} onOpened={journal.reload} />;
  }
  return (
    <>
      <p role="status" className="text-[14px] text-ink-muted">
        {t('journal.openUntil', { time: formatTime(journal.until) })}
      </p>
      {journal.entries.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title={t('journal.empty.title')}
          body={t('journal.empty.body')}
          action={<LinkButton to="/check-in">{t('journal.empty.action')}</LinkButton>}
        />
      ) : (
        <ol className="flex flex-col gap-4">
          {journal.entries.map((entry) => (
            <li key={entry.id}>
              <Card as="article" className="flex flex-col gap-2">
                <h2 className="text-[15px] font-semibold text-ink">
                  <time dateTime={entry.created_at}>
                    {t('journal.entryDate', { date: formatDateTime(entry.created_at) })}
                  </time>
                </h2>
                <p className="whitespace-pre-wrap break-words text-base text-ink">{entry.note}</p>
              </Card>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

/**
 * The lock screen: ask for the journal's own code, then enter it. Opened within a minute of the last
 * code (right after log in, say), the button counts down until Supabase Auth will send another.
 */
function Locked({ email, minutes, onOpened }) {
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const wait = useResendCountdown(email);

  const send = async () => {
    setError('');
    setSending(true);
    const errorKey = await requestCode(email);
    setSending(false);
    if (errorKey === CODE_TOO_SOON) return; // the count now shows on the button
    if (errorKey) setError(t(errorKey));
    else setSent(true);
  };

  const onSubmitCode = async (code) => {
    const errorKey = await verifyEmailCode(email, code);
    if (errorKey) return errorKey;
    // A code entered after the request opens the journal for this tab
    const { data, error: unlockError } = await supabase.rpc('journal_unlock');
    if (unlockError) {
      return unlockError.code === '28000' ? 'journal.code.stale' : 'auth.errors.generic';
    }
    setJournalKey(data.key);
    onOpened();
    return null;
  };

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex gap-3">
        <BookLock aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-ink" />
        <div>
          <h2 className="text-[19px] font-semibold text-ink">{t('journal.locked.title')}</h2>
          <p className="mt-1 max-w-xl text-[15px] text-ink-muted">
            {sent ? t('auth.code.lead', { email }) : t('journal.locked.body', { email, minutes })}
          </p>
        </div>
      </div>
      {sent ? (
        <EmailCodeForm
          email={email}
          submitLabel={t('journal.code.submit')}
          onSubmitCode={onSubmitCode}
          onResend={() => requestCode(email)}
          onBack={() => setSent(false)}
          backLabel={t('journal.code.back')}
        />
      ) : (
        <>
          <FormMessage>{error}</FormMessage>
          {wait > 0 && <p className="max-w-xl text-[15px] text-ink">{t('journal.locked.wait')}</p>}
          <Button
            size="lg"
            loading={sending}
            disabled={wait > 0}
            className="w-full md:w-auto md:self-start"
            onClick={send}
          >
            {wait > 0 ? countdownText('journal.locked.sendIn', wait) : t('journal.locked.send')}
          </Button>
        </>
      )}
    </Card>
  );
}
