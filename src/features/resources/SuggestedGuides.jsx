// "Suggested for you" (user request 2026-10-13, ui-cbf-visible): the top guides from the existing
// rank-resources ranking, shown after a check-in is saved (top 3) and on the student home (top 2).
// Relevance is shown by order only: no similarity, score, or band ever appears here.
import { useId } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { t } from '../../copy/index.js';
import { useAuth } from '../../lib/auth/useAuth.js';
import { Skeleton } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { ResourceCard } from '../public/ResourceCard.jsx';
import { recordResourceView, useRankedResources } from './useRankedResources.js';

/**
 * @param {{ limit: number, lead: string, enabled?: boolean, showLoading?: boolean,
 *   className?: string }} props
 *   lead: the line under the heading. showLoading: show a placeholder while the ranking loads
 *   (after a check-in); otherwise nothing shows until there is something to show (home row).
 *   Shows nothing when there is no check-in, no published guide, or the ranking failed.
 */
export function SuggestedGuides({
  limit,
  lead,
  enabled = true,
  showLoading = false,
  className = '',
}) {
  const { session } = useAuth();
  const { status, basis, resources } = useRankedResources({ enabled });
  const titleId = useId();
  if (status === 'loading' && showLoading) {
    return (
      <div className={className}>
        <p className="sr-only">{t('common.loading')}</p>
        <Skeleton lines={3} />
      </div>
    );
  }
  if (status !== 'ready' || basis !== 'latest_checkin' || resources.length === 0) return null;
  const top = resources.slice(0, limit);
  return (
    <section aria-labelledby={titleId} className={cx('flex flex-col gap-4', className)}>
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-[20px] font-semibold text-ink">
          {t('resources.suggested.title')}
        </h2>
        <p className="text-[15px] text-ink-muted">{lead}</p>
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
  );
}
