// Phase 15 · resource approval (2.1.5.3.3; Table 18). The panel asked that recommendations come
// from the guidance office. The administrator drafts and tags resources; here the office checks
// each one and publishes it (publish_resource records who approved it), or withdraws its approval
// (unpublish_resource). No student data on this page.
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { t } from '../../copy/index.js';
import { supabase } from '../../lib/supabase.js';
import { formatDate } from '../../lib/format.js';
import {
  Button,
  Card,
  Chip,
  Dialog,
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/ui/index.js';
import { FormMessage } from '../auth/AuthCard.jsx';
import { primaryArea } from '../public/primaryArea.js';

const k = (x, v) => t(`guidance.resources.${x}`, v);

export function ResourceApprovalPage() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ attempt: -1, status: 'loading', resources: [] });
  const [acting, setActing] = useState(null); // { kind: 'publish' | 'withdraw', resource }
  const [message, setMessage] = useState('');
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    supabase
      .from('resources')
      .select('id, title, url, attributes, verified_at, staff_accounts(display_name)')
      .order('title', { ascending: true })
      .then(({ data, error }) => {
        if (!active) return;
        setState({ attempt, status: error ? 'error' : 'ready', resources: error ? [] : data });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const status = state.attempt === attempt ? state.status : 'loading';
  const waiting = state.resources.filter((r) => !r.verified_at);
  const published = state.resources.filter((r) => r.verified_at);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-[28px] font-semibold leading-9 text-ink md:text-[32px] md:leading-10">
          {k('title')}
        </h1>
        <p className="max-w-3xl text-base text-ink-muted">{k('lead')}</p>
      </header>
      <p role="status" className="text-[15px] font-semibold text-ink empty:hidden">
        {message}
      </p>

      {status === 'loading' && <Skeleton lines={6} />}
      {status === 'error' && <ErrorState onRetry={reload} />}
      {status === 'ready' && (
        <>
          <section aria-labelledby="res-waiting" className="flex flex-col gap-3">
            <h2 id="res-waiting" className="text-[20px] font-semibold text-ink">
              {k('waitingTitle', { count: waiting.length })}
            </h2>
            {waiting.length === 0 ? (
              <EmptyState title={k('waitingEmpty')} />
            ) : (
              <ul className="flex flex-col gap-3">
                {waiting.map((r) => (
                  <ResourceRow key={r.id} resource={r}>
                    {r.url ? (
                      <Button
                        className="self-start"
                        onClick={() => setActing({ kind: 'publish', resource: r })}
                      >
                        {k('publish')}
                      </Button>
                    ) : (
                      <p className="text-[14px] text-ink-muted">{k('needsLink')}</p>
                    )}
                  </ResourceRow>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="res-published" className="flex flex-col gap-3">
            <h2 id="res-published" className="text-[20px] font-semibold text-ink">
              {k('publishedTitle', { count: published.length })}
            </h2>
            {published.length === 0 ? (
              <EmptyState title={k('publishedEmpty')} />
            ) : (
              <ul className="flex flex-col gap-3">
                {published.map((r) => (
                  <ResourceRow key={r.id} resource={r}>
                    <p className="text-[14px] text-ink">
                      {k('approvedBy', {
                        name: r.staff_accounts?.display_name ?? '',
                        date: formatDate(r.verified_at),
                      })}
                    </p>
                    <Button
                      variant="outline"
                      className="self-start"
                      onClick={() => setActing({ kind: 'withdraw', resource: r })}
                    >
                      {k('withdraw')}
                    </Button>
                  </ResourceRow>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {acting && (
        <ActionDialog
          {...acting}
          onClose={() => setActing(null)}
          onDone={() => {
            setMessage(
              k(acting.kind === 'publish' ? 'published' : 'withdrawn', {
                title: acting.resource.title,
              }),
            );
            setActing(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function ResourceRow({ resource: r, children }) {
  return (
    <li>
      <Card className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="text-[17px] font-semibold text-ink [overflow-wrap:anywhere]">{r.title}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <Chip>{primaryArea(r.attributes).label}</Chip>
            {r.url ? (
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1 text-[14px] text-ink underline [overflow-wrap:anywhere]"
              >
                {k('open')}
                <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
                <span className="sr-only">{k('newTab')}</span>
              </a>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col gap-2 md:items-end">{children}</div>
      </Card>
    </li>
  );
}

function ActionDialog({ kind, resource, onClose, onDone }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const p = (x) => k(`${kind}${x}`, { title: resource.title });
  const confirm = async () => {
    setSaving(true);
    setError('');
    const { error: e } = await supabase.rpc(
      kind === 'publish' ? 'publish_resource' : 'unpublish_resource',
      { p_resource_id: resource.id },
    );
    setSaving(false);
    if (e) return setError(p('Failed'));
    onDone();
  };
  return (
    <Dialog open title={p('Title')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-[15px] text-ink">{p('Body')}</p>
        <FormMessage>{error}</FormMessage>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button onClick={confirm} loading={saving}>
            {p('Confirm')}
          </Button>
          <Button variant="outline" onClick={onClose}>
            {k('cancel')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
