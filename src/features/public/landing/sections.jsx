// Landing page sections (ui-landing-v2; design: docs/design/HingaWeb-Landing.pdf).
import { lazy, Suspense, useId, useState } from 'react';
import { Link } from 'react-router';
import { BookOpen, Minus, Phone, Plus } from 'lucide-react';
import { t } from '../../../copy/index.js';
import { HOTLINES, GUIDANCE_OFFICE, emergencyHotline } from '../../../content/directory.js';
import { guideInfo } from '../../../content/guide-summaries.js';
import { RESOURCE_LIBRARY } from '../../../content/resource-library.js';
import { useBreathing } from '../../checkin/useBreathing.js';
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui/index.js';
import { cx } from '../../../components/ui/cx.js';
import { primaryArea } from '../primaryArea.js';
import {
  BooksArt,
  BubblesArt,
  ChatHeartArt,
  ChecklistArt,
  NightArt,
  WeekChartArt,
} from './illustrations.jsx';

/** Centred content column used by every section. */
export function Container({ className = '', children }) {
  return (
    <div className={cx('mx-auto w-full max-w-[1152px] px-4 md:px-6', className)}>{children}</div>
  );
}

// ---------- How HingaWeb works (#how) ----------
export function HowItWorks() {
  const steps = [
    { n: 1, Art: ChecklistArt, bg: 'bg-lavender', kicker: 'text-accent' },
    { n: 2, Art: WeekChartArt, bg: 'bg-mint', kicker: 'text-mint-ink' },
    { n: 3, Art: ChatHeartArt, bg: 'bg-peach', kicker: 'text-help-ink' },
  ];
  return (
    <section id="how" aria-labelledby="how-title" className="scroll-mt-6">
      <Container className="flex flex-col gap-8 py-10">
        <div className="flex flex-col gap-2">
          <h2 id="how-title" className="text-[30px] font-extrabold text-ink md:text-[36px]">
            {t('public.landing.how.title')}
          </h2>
          <p className="text-[16px] text-ink-muted">{t('public.landing.how.lead')}</p>
        </div>
        {/* Mobile pass (2026-12-13): one column that cannot grow (minmax(0, 1fr)) and cards that
            may shrink. The box has its own width and the drawing is positioned inside it, so the
            drawing never sizes the box: before, iOS Safari up to 26 took the box's width from its
            height and grew it on every layout pass, off the right edge. Phones cap it at 200 px. */}
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {steps.map(({ n, Art, bg, kicker }) => (
            <li
              key={n}
              className="card-hover flex min-w-0 flex-col gap-2 rounded-[22px] border border-transparent"
            >
              <div
                className={cx(
                  'relative aspect-[3/2] max-h-[200px] w-full rounded-[22px] md:max-h-none',
                  bg,
                )}
              >
                <Art
                  className="absolute top-4 left-4 size-[calc(100%_-_2rem)]"
                  days={t('public.landing.how.days')}
                />
              </div>
              <p className={cx('mt-2 text-[13px] font-bold', kicker)}>
                {t(`public.landing.how.step${n}Kicker`)}
              </p>
              <h3 className="text-[20px] font-bold text-ink">
                {t(`public.landing.how.step${n}Title`)}
              </h3>
              <p className="text-[15px] leading-relaxed text-ink-muted">
                {t(`public.landing.how.step${n}Body`)}
              </p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

// ---------- Breathe (#breathe) ----------
export function BreatheSection() {
  const { phase, left, done, running, reduced, scale, duration, start, stop } = useBreathing();
  const status = phase
    ? t(`checkin.breath.${phase.key}`)
    : done
      ? t('checkin.breath.done')
      : t('public.landing.breathe.ready');
  return (
    <section
      id="breathe"
      aria-labelledby="breathe-title"
      className="scroll-mt-6 bg-mint text-mint-ink"
    >
      <Container className="grid items-center gap-8 py-12 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2
            id="breathe-title"
            className="text-[32px] leading-tight font-extrabold md:text-[40px]"
          >
            {t('public.landing.breathe.title1')}
            <br />
            {t('public.landing.breathe.title2')}
          </h2>
          <p className="max-w-[520px] text-[16px] leading-relaxed">
            {t('public.landing.breathe.body')}
          </p>
          <p className="flex flex-wrap gap-x-4 text-[14px]">
            {[
              ['inFor', 4],
              ['holdFor', 4],
              ['outFor', 6],
            ].map(([k, n]) => (
              <span key={k}>
                <strong>{t(`public.landing.breathe.${k}`)}</strong>{' '}
                {t('public.landing.breathe.forSeconds', { n })}
              </span>
            ))}
          </p>
          <button
            type="button"
            onClick={running ? stop : start}
            className="btn-motion inline-flex min-h-11 items-center self-start rounded-control bg-mint-ink px-5 text-[15px] font-semibold text-white shadow-[3px_3px_0_var(--color-surface)]"
          >
            {running ? t('public.landing.breathe.stop') : t('public.landing.breathe.start')}
          </button>
        </div>
        <div className="flex flex-col items-center gap-4">
          {!reduced && (
            <div aria-hidden="true" className="flex size-56 items-center justify-center">
              <div
                className="flex size-56 items-center justify-center rounded-full bg-mint-ink/10"
                style={{
                  scale: String(scale + 0.15),
                  transition: `scale ${duration}s ease-in-out`,
                }}
              >
                <div className="flex size-40 items-center justify-center rounded-full bg-mint-ink/15">
                  <div className="size-28 rounded-full bg-surface shadow-[0_6px_18px_rgb(31_63_50/0.15)]" />
                </div>
              </div>
            </div>
          )}
          <p className="text-center text-[20px] font-semibold">
            <span role="status">{status}</span>
            {phase && reduced && (
              <span aria-hidden="true" className="ml-2 tabular-nums">
                {left}
              </span>
            )}
          </p>
          {!running && !done && (
            <p className="text-center text-[13px]">{t('public.landing.breathe.readyHint')}</p>
          )}
        </div>
      </Container>
    </section>
  );
}

// ---------- Short reads for real days ----------
// Three published guides, in this order of preference (sleep first, as in the design). A draft or
// missing guide is skipped and the next published one takes its place.
const PREFERRED = [
  'sleep-problems',
  'exam-stress',
  'friends',
  'down-and-unable-to-cope',
  'problems-at-school',
  'self-care',
];
const slugOf = (url) => {
  try {
    return new URL(url).pathname.split('/').filter(Boolean).at(-1);
  } catch {
    return '';
  }
};

// 26 December 2026: the library's exam guide ("Exam stress: staying steady before tests") links to a
// page whose address does not end in "exam-stress", so it is known by its title, taken from the
// library itself. The YoungMinds guides on staging are still known by their link.
const EXAM_TITLE = RESOURCE_LIBRARY.find((g) => g.key === 'exam-stress')?.title;
/** Which picture a guide gets, and where it sorts: 'exam-stress', 'sleep-problems' or its link's end. */
const readKind = (resource) =>
  EXAM_TITLE && resource.title?.trim() === EXAM_TITLE ? 'exam-stress' : slugOf(resource.url);

// 14 December 2026: on the large card, the exam guide's picture is an animation (ExamPressureArt).
// Its module, the player and the animation are fetched only after the page has loaded and the
// browser is idle; until the first frame is drawn, and if anything fails (offline), the still
// drawing stays, with no error.
const afterLoadAndIdle = () =>
  new Promise((resolve) => {
    const idle = () =>
      window.requestIdleCallback
        ? window.requestIdleCallback(() => resolve(), { timeout: 4000 })
        : setTimeout(resolve, 1500);
    if (document.readyState === 'complete') idle();
    else window.addEventListener('load', idle, { once: true });
  });
const ExamPressureArt = lazy(() =>
  afterLoadAndIdle()
    .then(() => import('./ExamPressureArt.jsx'))
    .then(
      (m) => ({ default: m.ExamPressureArt }),
      () => ({ default: ({ still }) => still }),
    ),
);
// The still drawing, the size it has always had: 3/4 of the frame's height, centred.
const EXAM_STILL = <BooksArt className="absolute top-[12.5%] left-[12.5%] size-3/4" />;

/** The thumbnail for a guide: night sky for sleep, books for exams, chat bubbles otherwise. */
function ReadArt({ slug, className }) {
  if (slug === 'sleep-problems') return <NightArt className={className} />;
  if (slug === 'exam-stress') return <BooksArt className={className} />;
  return <BubblesArt className={className} />;
}

export function ShortReads({ status, resources, reload }) {
  const ranked = [...resources].sort((a, b) => {
    const ia = PREFERRED.indexOf(readKind(a));
    const ib = PREFERRED.indexOf(readKind(b));
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const picks = ranked.slice(0, 3);
  return (
    <section aria-labelledby="reads-title">
      <Container className="flex flex-col gap-6 py-10">
        <div className="flex items-end justify-between gap-4">
          <h2 id="reads-title" className="text-[28px] font-extrabold text-ink md:text-[34px]">
            {t('public.landing.reads.title')}
          </h2>
          <Link
            to="/guides"
            className="inline-flex min-h-11 items-center text-[14px] font-semibold text-accent underline"
          >
            {t('public.landing.reads.browse')}
          </Link>
        </div>
        {status === 'loading' && <Skeleton lines={4} />}
        {status === 'error' && <ErrorState onRetry={reload} />}
        {status === 'ready' && picks.length === 0 && (
          <EmptyState
            icon={BookOpen}
            title={t('public.guides.emptyTitle')}
            body={t('public.guides.emptyBody')}
          />
        )}
        {status === 'ready' && picks.length > 0 && (
          <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
            <ReadCard resource={picks[0]} large />
            {picks.length > 1 && (
              <ul className="flex flex-col gap-5">
                {picks.slice(1).map((r) => (
                  <li key={r.id}>
                    <ReadCard resource={r} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Container>
    </section>
  );
}

function ReadCard({ resource, large = false }) {
  const slug = readKind(resource);
  const { summary } = guideInfo(resource.url);
  const area = primaryArea(resource.attributes);
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('public.guides.readLabel', { title: resource.title })}
      className={cx(
        'card-hover flex gap-4 rounded-[22px] border border-transparent p-1',
        large ? 'flex-col' : 'flex-row items-start',
      )}
    >
      {large && slug === 'exam-stress' ? (
        <ExamPressureFrame />
      ) : large ? (
        // The night sky fills the frame; the other pictures sit centred on a matching tint.
        <span
          className={cx(
            'flex aspect-[16/10] w-full shrink-0 items-center justify-center overflow-hidden rounded-[22px]',
            slug === 'sleep-problems' ? '' : 'bg-blush-strong/50',
          )}
        >
          <ReadArt
            slug={slug}
            className={slug === 'sleep-problems' ? 'h-full w-full' : 'h-3/4 w-auto'}
          />
        </span>
      ) : (
        <span className="block size-20 shrink-0 overflow-hidden rounded-[16px]">
          <ReadArt slug={slug} className="h-full w-full" />
        </span>
      )}
      <span className="flex flex-col gap-1">
        <span className="text-[13px] font-bold text-accent">{area.label}</span>
        <h3 className={cx('font-bold text-ink', large ? 'text-[22px]' : 'text-[17px]')}>
          {resource.title}
        </h3>
        {summary && <span className="line-clamp-2 text-[14px] text-ink-muted">{summary}</span>}
      </span>
    </a>
  );
}

/**
 * The large card's frame for the exam guide. Built like the How it works boxes (mobile pass): the
 * frame takes its width from the card and is at most 200 px tall on phones, and the picture is
 * positioned inside it, so the picture never sizes the frame (iOS Safari up to 26 grew such boxes
 * sideways). The picture is a square as tall as the frame: decorative, hidden from screen readers,
 * and taps go through it to the card's link.
 */
function ExamPressureFrame() {
  return (
    <span className="relative block aspect-[16/10] max-h-[200px] w-full shrink-0 overflow-hidden rounded-[22px] bg-butter/50 md:max-h-none">
      <span
        aria-hidden="true"
        data-testid="exam-art"
        className="pointer-events-none absolute top-0 left-1/2 aspect-square w-[62.5%] max-w-[200px] -translate-x-1/2 md:max-w-none"
      >
        <Suspense fallback={EXAM_STILL}>
          <ExamPressureArt still={EXAM_STILL} />
        </Suspense>
      </span>
    </span>
  );
}

// ---------- If you need help right now (#help) ----------
export function HelpPanel() {
  const emergency = emergencyHotline();
  const office = [GUIDANCE_OFFICE.location, GUIDANCE_OFFICE.hours].filter(Boolean).join(' · ');
  return (
    <section id="help" className="scroll-mt-6">
      <Container className="py-6">
        <aside
          aria-labelledby="help-title"
          className="grid gap-8 rounded-[28px] bg-help-bg p-6 text-help-ink md:grid-cols-[1fr_1.25fr] md:p-10"
        >
          <div className="flex flex-col gap-3">
            <h2 id="help-title" className="text-[30px] leading-tight font-extrabold md:text-[34px]">
              {t('public.landing.help.title')}
            </h2>
            <p className="text-[15px] leading-relaxed">
              {t('public.landing.help.lead')}{' '}
              {t('public.emergency.notice', { number: emergency.number })}
            </p>
          </div>
          <ul className="flex flex-col">
            {HOTLINES.map((h, i) => (
              <li
                key={h.id}
                className="flex flex-col gap-3 border-b border-help-strip py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <h3 className="text-[16px] font-bold">{h.name}</h3>
                  <p className="text-[13px]">{h.note}</p>
                </div>
                <a
                  href={`tel:${h.dial}`}
                  aria-label={t('public.hotlines.callLabel', { name: h.name, number: h.number })}
                  className={cx(
                    'btn-motion inline-flex min-h-11 max-w-full shrink-0 items-center gap-2 self-start rounded-control px-4 py-2 text-left text-[14px] leading-snug font-semibold sm:self-auto',
                    i === 0
                      ? 'bg-help-ink text-white'
                      : 'border border-help-ink bg-surface text-help-ink',
                  )}
                >
                  <Phone aria-hidden="true" className="size-4 shrink-0" />
                  {t('public.hotlines.call', { number: h.number })}
                </a>
              </li>
            ))}
            <li className="flex flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-[16px] font-bold">{t('public.landing.help.officeTitle')}</h3>
                <p className="text-[13px]">{office}</p>
              </div>
              <Link
                to="/request"
                className="btn-motion inline-flex min-h-11 shrink-0 items-center self-start rounded-control border border-help-ink bg-surface px-4 text-[14px] font-semibold text-help-ink sm:self-auto"
              >
                {t('public.landing.help.request')}
              </Link>
            </li>
          </ul>
        </aside>
      </Container>
    </section>
  );
}

// ---------- Questions students ask ----------
export function Faq() {
  const number = emergencyHotline().number;
  return (
    <section aria-labelledby="faq-title">
      <Container className="max-w-[760px] py-10">
        <h2 id="faq-title" className="mb-6 text-[28px] font-extrabold text-ink md:text-[34px]">
          {t('public.landing.faq.title')}
        </h2>
        <ul className="border-t border-line">
          {[1, 2, 3, 4].map((n) => (
            <FaqItem
              key={n}
              question={t(`public.landing.faq.q${n}`)}
              answer={t(`public.landing.faq.a${n}`, { number })}
            />
          ))}
        </ul>
      </Container>
    </section>
  );
}

function FaqItem({ question, answer }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li className="border-b border-line">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          id={`${id}-button`}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left font-sans text-[15px] font-bold text-ink"
        >
          {question}
          {open ? (
            <Minus aria-hidden="true" className="size-5 shrink-0 text-accent" />
          ) : (
            <Plus aria-hidden="true" className="size-5 shrink-0 text-accent" />
          )}
        </button>
      </h3>
      {/* Smooth open: the row grows from 0 to its natural height (no movement with reduced motion). */}
      <div
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-button`}
        inert={!open}
        className={cx(
          'grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="overflow-hidden">
          <p className="pb-4 text-[15px] leading-relaxed text-ink-muted">{answer}</p>
        </div>
      </div>
    </li>
  );
}
