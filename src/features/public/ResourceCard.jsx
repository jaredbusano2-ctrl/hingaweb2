// One verified resource: area chip, title, caption, source line, and a link that opens the source
// in a new tab. The caption and source come from src/content/guide-summaries.js (by link).
// Phase 06 reuses this card: it passes `area` (computed on the server, so no attribute vector
// reaches the browser, 2.1.6.1.5) and onOpen to record a resource view.
// topMatch (ui-cbf-visible, user request 2026-10-13): a small "Top match" chip on the first three
// guides of the ranked list on /resources. It marks order only; no number is shown.
import { ArrowRight } from 'lucide-react';
import { t } from '../../copy/index.js';
import { Card, Chip } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { CRITERIA } from '../../config/vocabulary.js';
import { primaryArea } from './primaryArea.js';
import { guideInfo } from '../../content/guide-summaries.js';

export function ResourceCard({ resource, onOpen, topMatch = false, className = '' }) {
  const area = resource.area
    ? { label: CRITERIA.find((c) => c.attribute === resource.area)?.studentLabel ?? '' }
    : primaryArea(resource.attributes);
  const { summary, source } = guideInfo(resource.url);
  return (
    <Card as="article" className={cx('card-hover flex flex-col gap-3', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Chip>{area.label}</Chip>
        {topMatch && (
          <span className="rounded-full bg-ink px-2.5 py-0.5 text-[12px] font-semibold text-white">
            {t('resources.topMatch')}
          </span>
        )}
      </div>
      <h3 className="text-[17px] font-semibold text-ink">{resource.title}</h3>
      {summary && (
        // The whole summary (2-3 sentences for the resource library, 24 December 2026).
        <p className="text-[15px] leading-normal text-ink-muted">{summary}</p>
      )}
      {source && (
        <p className="text-[13px] text-ink-muted">{t('public.guides.source', { source })}</p>
      )}
      <div className="mt-auto flex items-center justify-end gap-3 border-t border-line pt-3">
        <a
          href={resource.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOpen?.(resource)}
          aria-label={t('public.guides.readLabel', { title: resource.title })}
          className="inline-flex min-h-11 items-center gap-1 rounded-control font-semibold text-ink"
        >
          {t('public.guides.read')}
          <ArrowRight aria-hidden="true" className="arrow-slide size-4" />
        </a>
      </div>
    </Card>
  );
}
