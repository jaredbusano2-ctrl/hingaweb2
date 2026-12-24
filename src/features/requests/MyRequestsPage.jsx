// "My Requests" in the student menu (user decision 2026-12-18): the same progress card as on the
// check-in page (Sent, Seen by the guidance office, Closed), on its own page, with a line when the
// student has not sent a request yet.
import { t } from '../../copy/index.js';
import { usePageTitle } from '../../lib/usePageTitle.js';
import { MyRequests } from './MyRequests.jsx';

export function MyRequestsPage() {
  usePageTitle(t('request.mine.pageTitle'));
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[28px] font-semibold leading-9 text-ink md:text-[32px] md:leading-10">
        {t('request.mine.pageTitle')}
      </h1>
      <MyRequests showEmpty />
    </div>
  );
}
