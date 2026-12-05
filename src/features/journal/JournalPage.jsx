// Phase 12 · the journal (1.3.2.6). The notes from the student's own check-ins, read only through
// my_journal(), which needs a 6-digit email code entered in the last 10 minutes. Past that, the
// screen locks and asks for a new code. Owner-only; staff can never open it.
import { useCallback, useEffect, useState } from 'react';
import { BookLock, Lock, NotebookPen } from 'lucide-react';
import { t } from '../../copy/index.js';
import { supabase } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth/useAuth.js';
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
import { usePageTitle } from '../../lib/usePageTitle.js';

/** my_journal() as a screen state: loading, locked (fresh_code_required), open, or error. */
function useJournal() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ attempt: -1, status: 'loading' });
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    supabase.rpc('my_journal').then(({ data, error }) => {
      if (!active) return;
      if (error) setState({ attempt, status: error.code === '28000' ? 'locked' : 'error' });
      else setState({ attempt, status: 'open', entries: data.entries, until: data.unlocked_until });
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  // When the 10 minutes are up, the notes leave the screen (the database refuses them by then too).
  useEffect(() => {
    if (state.status !== 'open') return undefined;
    const left = new Date(state.until).getTime() - Date.now();
    const timer = setTimeout(() => setState({ attempt, status: 'locked' }), Math.max(left, 0));
    return () => clearTimeout(timer);
  }, [state, attempt]);

  return { ...(state.attempt === attempt ? state : { status: 'loading' }), reload };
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
  if (journal.status === 'locked') return <Locked email={email} onOpened={journal.reload} />;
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

/** The lock screen: send a code to the account's own email, then enter it. */
function Locked({ email, onOpened }) {
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const send = async () => {
    setError('');
    setSending(true);
    const errorKey = await sendLoginCode(email);
    setSending(false);
    if (errorKey) setError(t(errorKey));
    else setSent(true);
  };

  const onSubmitCode = async (code) => {
    const errorKey = await verifyEmailCode(email, code);
    if (errorKey) return errorKey;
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
            {sent ? t('auth.code.lead', { email }) : t('journal.locked.body', { email })}
          </p>
        </div>
      </div>
      {sent ? (
        <EmailCodeForm
          submitLabel={t('journal.code.submit')}
          onSubmitCode={onSubmitCode}
          onResend={() => sendLoginCode(email)}
          onBack={() => setSent(false)}
          backLabel={t('journal.code.back')}
        />
      ) : (
        <>
          <FormMessage>{error}</FormMessage>
          <Button
            size="lg"
            loading={sending}
            className="w-full md:w-auto md:self-start"
            onClick={send}
          >
            {t('journal.locked.send')}
          </Button>
        </>
      )}
    </Card>
  );
}
