// Dec 2026 Phase 4 (panel comment): the 24/7 hotlines sit above every list of guides, so a student
// sees them before any guide (ResourcesPage, SuggestedGuides). Same hotlines, wording, and notice as
// the landing page card (NeedHelpCard). Static: no network needed.
import { useId } from 'react';
import { t } from '../../copy/index.js';
import { Card } from '../../components/ui/index.js';
import { HotlineList } from '../public/HotlineList.jsx';
import { EmergencyNotice } from '../public/EmergencyNotice.jsx';

export function HotlinesFirst() {
  const titleId = useId();
  return (
    <Card as="aside" aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 id={titleId} className="text-[17px] font-semibold text-ink">
        {t('public.hotlines.cardTitle')}
      </h2>
      <p className="text-[14px] text-ink-muted">{t('public.hotlines.cardLead')}</p>
      <HotlineList variant="outline" />
      <EmergencyNotice />
    </Card>
  );
}
