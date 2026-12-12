// "Suggested for you" (user request 2026-10-13, ui-cbf-visible): the top guides from the existing
// rank-resources ranking, shown after a check-in is saved (top 3) and on the student home (top 2).
// Relevance is shown by order only: no similarity, score, or band ever appears here.
// Dec 2026 Phase 4: wherever the guides show, the 24/7 hotlines come first, above them. Decision 2
// (2026-12-12): a screen that already shows the hotlines above this block passes hotlines={false},
// so they appear once, at the top.
import { useId } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { t } from '../../copy/index.js';
import { useAuth } from '../../lib/auth/useAuth.js';
import { Skeleton } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { ResourceCard } from '../public/ResourceCard.jsx';
import { HotlinesFirst } from './HotlinesFirst.jsx';
import { recordResourceView, useRankedResources } from './useRankedResources.js';

/**
 * @param {{ limit: number, lead: string, enabled?: boolean, showLoading?: boolean,
 *   hotlines?: boolean, className?: string }} props
 *   lead: the line under the heading. showLoading: show a placeholder while the ranking loads
 *   (after a check-in); otherwise nothing shows until there is something to show (home row).
 *   generalLead (Phase 13): after a "doing well" check-in the server sends the general list (A to
 *   Z, not matched); it shows, as "Guides to keep handy", only where this line is given.
 *   Shows nothing when there is no check-in, no published guide, or the ranking failed.
 *   hotlines: the 24/7 hotline card above the guides. false where the screen shows the hotlines
 *   itself, above this block (the request-sent screen, the student home).
 *   className: on the wrapper that holds the hotlines and the guides.
 */
export function SuggestedGuides({
  limit,
  lead,
  generalLead = null,
  enabled = true,
  showLoading = false,
  hotlines = true,
  className = '',
}) {
  const { session } = useAuth();
  const { status, basis, resources } = useRankedResources({ enabled });
  const titleId = useId();
  const general = basis === 'general' && generalLead != null;
  if (status === 'loading' && showLoading) {
    return (
      <div className={className}>
        <p className="sr-only">{t('common.loading')}</p>
        <Skeleton lines={3} />
      </div>
    );
  }
  if (status !== 'ready' || !(basis === 'latest_checkin' || general) || resources.length === 0)
    return null;
  const top = resources.slice(0, limit);
  return (
    <div className={cx('flex flex-col gap-6', className)}>
      {hotlines && <HotlinesFirst />}
      <section aria-labelledby={titleId} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="text-[20px] font-semibold text-ink">
            {general ? t('resources.general.title') : t('resources.suggested.title')}
          </h2>
          <p className="text-[15px] text-ink-muted">{general ? generalLead : lead}</p>
        </div>
        <ol className={cx('grid gap-4 sm:grid-cols-2', limit >= 3 && 'lg:grid-cols-3')}>
          {top.map((r) => (
            <li key={r.id} className="flex">
              <ResourceCard
                resource={r}
                onOpen={(res) => recordResourceView(session.user.id, res)}
                className="h-full w-full"
              />
            </li>
          ))}
        </ol>
        <Link
          to="/resources"
          className="inline-flex min-h-11 items-center gap-1 self-start font-semibold text-ink underline"
        >
          {t('resources.suggested.seeAll')}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </section>
    </div>
  );
}
