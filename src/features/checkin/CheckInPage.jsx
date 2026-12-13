// Fig 11 · private check-in (2.1.5.1.3, 2.1.5.1.4, 2.1.5.1.7, 2.1.6.2.7; D-08, D-09; N-01).
// Owner-only: the row is written with the student's own session and RLS. No score is ever shown.
// Ticking a crisis item opens /crisis at once (no server wait) and sends the event in the background.
// Phase 13: the Rizalian Wellness Check (2.1.3.11). Mood first; a student who is doing well gets an
// encouraging message and the note, and only mood is saved (nothing scored). See docs/branching.md.
// Dec 2026 Phase 3: both paths end on a review step, the only one with Save. It lists every answer
// with an Edit button. The safety items stay on it too, as on every step.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Gauge,
  HandHeart,
  House,
  Lock,
  Shield,
  Smile,
} from 'lucide-react';
import { t } from '../../copy/index.js';
import {
  STAGES,
  checkinSteps,
  isDoingWell,
  itemFor,
  savedColumns,
  storedValue,
} from '../../config/checkin-items.js';
import { supabase } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth/useAuth.js';
import {
  Button,
  Card,
  Checkbox,
  Chip,
  Field,
  LinkButton,
  ScaleButtons,
  Skeleton,
  Textarea,
  Toast,
} from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { FormMessage } from '../auth/AuthCard.jsx';
import { clearDraft, loadDraft, saveDraft } from './checkinDraft.js';
import { useCrisisItems } from './useCrisisItems.js';
import { useKeyboardInset } from './useKeyboardInset.js';
import { PromptDialog } from './PromptDialog.jsx';
import { BreathCard } from './BreathCard.jsx';
import { reportCrisisItem, useCrisisReport } from '../crisis/crisisReport.js';
import { CrisisStatus } from '../crisis/CrisisStatus.jsx';
import { MyRequests } from '../requests/MyRequests.jsx';
import { SuggestedGuides } from '../resources/SuggestedGuides.jsx';
import { usePageTitle } from '../../lib/usePageTitle.js';

// One small icon per question card, a visual anchor only (aria-hidden; ui-students item 8).
const QUESTION_ICONS = {
  c1: BookOpen, // school work
  c2: House, // home and family
  c3: Compass, // future
  c4: HandHeart, // managing
  mood: Smile,
  stress: Gauge,
};
// The three concern questions share one lead: "What is taking up the most space?" (Phase 13).
const CONCERN_COLUMNS = ['c1', 'c2', 'c3'];
// Mobile pass: the bar's buttons are the md size on phones (44 px tall, so Back and "Save
// check-in" fit side by side at 320 px) and the lg size from md up, as before.
const BAR_BUTTON = 'md:min-h-12 md:px-6 md:text-base';

export function CheckInPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const owner = session.user.id;
  const [draft, setDraft] = useState(() => loadDraft(owner));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [prompt, setPrompt] = useState(null); // { checkinId, type } while Fig 15 is open
  const [dismissing, setDismissing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [noteFocused, setNoteFocused] = useState(false);
  const [direction, setDirection] = useState('next'); // slide direction for the step animation
  const stepHeading = useRef(null);
  const moved = useRef(false); // true after Back/Next, so focus moves only then (not on first load)
  const barRef = useRef(null);
  const noteRef = useRef(null);
  // Mobile pass: while the note has focus, how far the phone keyboard covers the page (0 if none).
  const keyboard = useKeyboardInset(noteFocused, barRef, noteRef);
  const crisisItems = useCrisisItems();
  const report = useCrisisReport(owner);

  const update = (patch) => {
    setDraft((d) => {
      const next = { ...d, ...patch };
      saveDraft(owner, next);
      return next;
    });
  };
  const answer = (column, value) => update({ answers: { ...draft.answers, [column]: value } });
  // One question per screen (ui-interactive Part 2). Phase 13: the screens come from the answers so
  // far (checkinSteps): mood, then either the note (doing well) or the concerns, coping, stress, a
  // safety step, and the note. Dec 2026 Phase 3: the last screen is always the review and Save. The
  // step lives in the in-memory draft, so it survives a trip to /crisis and back. Moving on is
  // always manual (Next).
  const steps = checkinSteps(draft.answers);
  const LAST = steps.length - 1; // the review step, with Save
  const step = Math.min(Math.max(draft.step ?? 0, 0), LAST);
  const current = steps[step];
  const doingWell = isDoingWell(draft.answers);
  // fromReview: the student chose Edit on the review step. It stays set while they move between
  // steps, and clears once they are back on the review step.
  const goTo = (to, dir, fromReview = false) => {
    moved.current = true;
    setDirection(dir);
    update({ step: to, fromReview: fromReview && to !== LAST });
  };
  useEffect(() => {
    if (!moved.current) return;
    // After Back/Next, move focus to the new step's heading so keyboard and screen reader users
    // start at the new question (no outline: data-route-focus).
    stepHeading.current?.focus();
  }, [step]);
  const columns = savedColumns(draft.answers);
  const complete = columns.every((c) => draft.answers[c] != null);
  // After Edit, the way on is straight back to the review once every question on this path is
  // answered. A changed first answer can add questions ("Good" to "Low"): Next walks through them.
  const backToReview = draft.fromReview && complete && step < LAST;
  // Only this path's questions count (not the note, not the safety items). No other number is shown.
  const progress = t('checkin.progress', {
    answered: columns.filter((c) => draft.answers[c] != null).length,
    total: columns.length,
  });

  // While there is an unsaved answer or note, closing or reloading the tab asks first (the
  // browser's own prompt, no custom text). In-app navigation, including ticking a safety item,
  // never unloads the page, so it never triggers this; the draft stays in page memory.
  const unsaved =
    !saved && (Object.values(draft.answers).some((v) => v != null) || draft.note !== '');
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const onTick = (itemId) => {
    if (draft.ticked.includes(itemId)) return;
    update({ ticked: [...draft.ticked, itemId] });
    reportCrisisItem(owner, itemId); // background; never awaited (2.1.6.1.6)
    navigate('/crisis');
  };

  const onSave = async () => {
    setError('');
    setSaving(true);
    const row = { student_id: owner, note: draft.note.trim() === '' ? null : draft.note };
    // Mood only, or all six (Phase 11 decision 1). Answers left over from the other path stay out.
    for (const column of columns) row[column] = storedValue(itemFor(column), draft.answers[column]);
    const { data, error: insertError } = await supabase
      .from('checkins')
      .insert(row)
      .select('id')
      .single();
    if (insertError || !data) {
      setSaving(false);
      setError(t('checkin.saveError'));
      return;
    }
    // Saved. The prompt check runs on the server; only the prompt type comes back (N-01).
    clearDraft();
    setDraft(loadDraft(owner));
    if (doingWell) {
      // Nothing is scored after a "doing well" check-in, so there is no prompt to check.
      setSaving(false);
      setSaved(true);
      return;
    }
    const { data: result, error: fnError } = await supabase.functions.invoke('evaluate-checkin', {
      body: { checkin_id: data.id },
    });
    setSaving(false);
    if (!fnError && (result?.prompt === 'max_sev' || result?.prompt === 'gray_zone')) {
      setPrompt({ checkinId: data.id, type: result.prompt });
    } else {
      setSaved(true);
    }
  };

  const onSend = () => {
    navigate('/request', { state: { promptCheckinId: prompt.checkinId, promptType: prompt.type } });
  };

  const onNotNow = async () => {
    setDismissing(true);
    // Owner-only record of the student's own answer (Table 21). Never shown to staff.
    const { error: dismissError } = await supabase.from('prompt_events').insert({
      student_id: owner,
      checkin_id: prompt.checkinId,
      type: prompt.type,
      outcome: 'dismissed',
    });
    if (dismissError && import.meta.env.DEV) console.error('prompt_events insert failed');
    setDismissing(false);
    setPrompt(null);
    setSaved(true);
  };

  usePageTitle(saved ? t('checkin.saved.title') : t('checkin.title'));

  if (saved)
    return (
      <div className="flex flex-col gap-6">
        <SavedCard />
        {/* ui-cbf-visible: the top 3 guides for the check-in just saved (rank-resources). Shown
            only here, after any help offer was answered; never on /crisis. Phase 13: after a
            "doing well" check-in the guides are the general list, A to Z. */}
        <SuggestedGuides
          limit={3}
          lead={t('resources.suggested.afterCheckin')}
          generalLead={t('resources.general.afterCheckin')}
          showLoading
        />
        <MyRequests />
      </div>
    );

  const item = current.column ? itemFor(current.column) : null;
  const questionSteps = steps.filter((s) => s.column);
  const hintKey =
    item?.hintKey ?? (CONCERN_COLUMNS.includes(item?.column) ? 'checkin.concernsHint' : null);
  const NoteTitle = doingWell ? 'h3' : 'h2';
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <Chip className="self-start">
          <Lock aria-hidden="true" className="size-4" />
          {t('checkin.chip')}
        </Chip>
        <h1 className="text-[28px] font-semibold leading-9 text-ink md:text-[32px] md:leading-10">
          {t('checkin.title')}
        </h1>
        <p className="text-base text-ink-muted">{t('checkin.lead')}</p>
        <Stepper steps={steps} step={step} />
      </header>

      {/* Optional breathing exercise before the first question (Part 3). Skip moves focus on. */}
      {step === 0 && <BreathCard onSkip={() => stepHeading.current?.focus()} />}

      {/* The current step, keyed so it slides and fades in (reduced motion: no movement). */}
      <div
        key={step}
        className={direction === 'next' ? 'animate-step-in-next' : 'animate-step-in-back'}
      >
        {item ? (
          <Card className="max-sm:p-3">
            <ScaleButtons
              legendRef={stepHeading}
              name={item.column}
              legend={`${questionSteps.indexOf(current) + 1}. ${t(item.textKey)}`}
              hint={hintKey ? t(hintKey) : ''}
              options={item.scale}
              value={draft.answers[item.column] ?? null}
              onChange={(v) => answer(item.column, v)}
              icon={QUESTION_ICONS[item.column]}
              markAnswered
            />
          </Card>
        ) : current.stage === 'safety' ? (
          // Phase 13: the safety step points at the items below, which stay on every step.
          <Card className="flex flex-col gap-2">
            <h2
              ref={stepHeading}
              tabIndex={-1}
              data-route-focus=""
              className="text-[17px] font-semibold text-ink"
            >
              {t('checkin.safetyStep.title')}
            </h2>
            <p className="text-base text-ink-muted">{t('checkin.safetyStep.body')}</p>
          </Card>
        ) : current.stage === 'review' ? (
          <ReviewCard
            steps={steps}
            answers={draft.answers}
            note={draft.note}
            headingRef={stepHeading}
            onEdit={(to) => goTo(to, 'back', true)}
          />
        ) : (
          <Card>
            {doingWell && (
              <div className="mb-5 flex flex-col gap-1">
                <h2
                  ref={stepHeading}
                  tabIndex={-1}
                  data-route-focus=""
                  className="text-[20px] font-semibold text-ink"
                >
                  {t('checkin.doingWell.title')}
                </h2>
                <p className="text-base text-ink-muted">{t('checkin.doingWell.body')}</p>
              </div>
            )}
            <NoteTitle
              ref={doingWell ? undefined : stepHeading}
              tabIndex={doingWell ? undefined : -1}
              data-route-focus={doingWell ? undefined : ''}
              className="mb-4 text-[17px] font-semibold text-ink"
            >
              {t('checkin.note.title')}
            </NoteTitle>
            <Field id="checkin-note" label={t('checkin.note.label')} hint={t('checkin.note.hint')}>
              <Textarea
                ref={noteRef}
                value={draft.note}
                placeholder={t('checkin.note.placeholder')}
                onChange={(e) => update({ note: e.target.value })}
                onFocus={() => setNoteFocused(true)}
                onBlur={() => setNoteFocused(false)}
              />
            </Field>
          </Card>
        )}
      </div>

      {/* The safety items stay on every step, exactly as before: ticking one opens /crisis at once. */}
      <section
        aria-labelledby="safety-title"
        className="flex flex-col gap-3 rounded-card border-2 border-ink bg-surface p-5 md:p-6"
      >
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-9 items-center justify-center rounded-control bg-blush"
          >
            <Shield className="size-5 text-ink" />
          </span>
          <h2 id="safety-title" className="text-[17px] font-semibold text-ink">
            {t('checkin.safety.title')}
          </h2>
        </div>
        <SafetyItems crisisItems={crisisItems} ticked={draft.ticked} onTick={onTick} />
        <p className="text-[14px] text-ink-muted">{t('checkin.safety.body')}</p>
        <CrisisStatus report={report} />
      </section>

      <FormMessage>{error}</FormMessage>
      {step === LAST && !complete && (
        <p className="text-[14px] text-ink-muted">{t('checkin.required')}</p>
      )}
      {/* Below md the bar sticks to the bottom of the screen: the answered count on one line, then
          Back on the left and Next (or Save) on the right, under 80 px tall (plus the iPhone home
          bar's safe area). The wrapper is display: contents there, so the bar's sticky area is the
          whole page column; sticky (not fixed) keeps its own place after the last card. While the
          phone keyboard is open over the page, the bar sits on top of it (useKeyboardInset). From
          md up it is a normal row: Back, count, Next, and Cancel on the right.
          Mobile pass: the phone styles are the base styles (md adds the rest), so older iPhones
          that ignore newer media queries still get this bar. */}
      <div className="contents md:flex md:items-center md:justify-between md:gap-3">
        <div
          ref={barRef}
          className="checkin-savebar sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line bg-surface px-4 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:static md:mx-0 md:flex-nowrap md:justify-start md:gap-4 md:border-t-0 md:bg-transparent md:p-0"
          style={keyboard ? { bottom: keyboard } : undefined}
        >
          {step > 0 ? (
            <Button
              variant="outline"
              className={cx('shrink-0', BAR_BUTTON)}
              onClick={() => goTo(step - 1, 'back', draft.fromReview)}
              iconLeft={<ArrowLeft aria-hidden="true" className="size-5" />}
            >
              {t('checkin.back')}
            </Button>
          ) : null}
          {/* The one polite live region for the answered count. One line; above the buttons on
              phones, between them from md up. */}
          <p
            role="status"
            className="order-first w-full text-[13px] leading-[18px] font-semibold whitespace-nowrap text-ink md:order-none md:w-auto md:text-[14px] md:leading-6"
          >
            {progress}
          </p>
          {backToReview ? (
            <Button
              className={cx('ml-auto shrink-0 md:ml-0', BAR_BUTTON)}
              onClick={() => goTo(LAST, 'next')}
              iconRight={<ArrowRight aria-hidden="true" className="size-5" />}
            >
              {t('checkin.review.back')}
            </Button>
          ) : step < LAST ? (
            <Button
              className={cx('ml-auto shrink-0 md:ml-0', BAR_BUTTON)}
              onClick={() => goTo(step + 1, 'next', draft.fromReview)}
              iconRight={<ArrowRight aria-hidden="true" className="size-5" />}
            >
              {t('checkin.next')}
            </Button>
          ) : (
            <Button
              className={cx('ml-auto shrink-0 md:ml-0', BAR_BUTTON)}
              onClick={onSave}
              disabled={!complete}
              loading={saving}
              iconLeft={<Check aria-hidden="true" className="size-5" />}
            >
              {t('checkin.save')}
            </Button>
          )}
        </div>
        <LinkButton to="/" variant="ghost" className="self-start">
          {t('checkin.cancel')}
        </LinkButton>
      </div>

      {/* The student's own requests and how far along they are (user request 2026-10-11). */}
      <MyRequests />

      <PromptDialog open={prompt != null} busy={dismissing} onSend={onSend} onNotNow={onNotNow} />
    </div>
  );
}

/**
 * Phase 13 · the labeled stepper (the panel asked for one): the stages of this path only (doing
 * well: Feeling, Note), finished stages with a check, the current one marked for screen readers
 * (aria-current). On a question screen it also says "Question n of m". No percentage.
 */
function Stepper({ steps, step }) {
  const stages = STAGES.filter((s) => steps.some((x) => x.stage === s));
  const at = stages.indexOf(steps[step].stage);
  const questions = steps.filter((s) => s.column);
  const n = questions.indexOf(steps[step]) + 1;
  return (
    <div className="flex flex-col gap-2">
      <ol aria-label={t('checkin.stepsLabel')} className="flex flex-wrap items-center gap-2">
        {stages.map((s, i) => (
          <li
            key={s}
            aria-current={i === at ? 'step' : undefined}
            className={cx(
              'flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors duration-200',
              i < at && 'border-ink bg-ink text-white',
              i === at && 'border-ink bg-blush-strong text-ink',
              i > at && 'border-line bg-surface text-ink-muted',
            )}
          >
            {i < at ? (
              <Check aria-hidden="true" className="size-3.5" />
            ) : (
              <span aria-hidden="true">{i + 1}</span>
            )}
            {t(`checkin.stages.${s}`)}
          </li>
        ))}
      </ol>
      {n > 0 && (
        <p className="text-[14px] font-semibold text-ink">
          {t('checkin.stepOf', { n, total: questions.length })}
        </p>
      )}
    </div>
  );
}

/**
 * Dec 2026 Phase 3 · the review step before Save: each question on this path with the answer as the
 * student tapped it (never a stored or scored value), then the note. Each row has an Edit button
 * that opens its step. It is a button, not a link: it changes the step on this page, not the
 * address. The safety step has no answer, so it has no row; its items stay below this card.
 */
function ReviewCard({ steps, answers, note, headingRef, onEdit }) {
  const questions = steps.filter((s) => s.column);
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2
          ref={headingRef}
          tabIndex={-1}
          data-route-focus=""
          className="text-[20px] font-semibold text-ink"
        >
          {t('checkin.review.title')}
        </h2>
        <p className="text-base text-ink-muted">{t('checkin.review.body')}</p>
      </div>
      <dl className="flex flex-col divide-y divide-line border-y border-line">
        {steps.map((s, i) => {
          if (s.column) {
            const item = itemFor(s.column);
            const n = questions.indexOf(s) + 1;
            const tapped = item.scale.find((o) => o.value === answers[s.column]);
            return (
              <ReviewRow
                key={s.column}
                term={`${n}. ${t(item.textKey)}`}
                editLabel={t('checkin.review.editQuestion', { n })}
                onEdit={() => onEdit(i)}
              >
                {tapped ? (
                  tapped.label
                ) : (
                  <span className="font-normal text-ink-muted">
                    {t('checkin.review.notAnswered')}
                  </span>
                )}
              </ReviewRow>
            );
          }
          if (s.stage !== 'note') return null;
          return (
            <ReviewRow
              key="note"
              term={t('checkin.review.note')}
              editLabel={t('checkin.review.editNote')}
              onEdit={() => onEdit(i)}
            >
              {note.trim() === '' ? (
                <span className="font-normal text-ink-muted">{t('checkin.review.noNote')}</span>
              ) : (
                <span className="font-normal break-words whitespace-pre-wrap">{note}</span>
              )}
            </ReviewRow>
          );
        })}
      </dl>
    </Card>
  );
}

function ReviewRow({ term, editLabel, onEdit, children }) {
  return (
    <div className="flex flex-col gap-1 py-3">
      <dt className="text-[15px] text-ink-muted">{term}</dt>
      <dd className="flex items-center justify-between gap-4">
        <span className="min-w-0 text-base font-semibold text-ink">{children}</span>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex min-h-11 shrink-0 items-center rounded-control px-2 font-semibold text-ink underline"
        >
          {t('checkin.review.edit')} <span className="sr-only">{editLabel}</span>
        </button>
      </dd>
    </div>
  );
}

function SafetyItems({ crisisItems, ticked, onTick }) {
  if (crisisItems.status === 'loading') return <Skeleton lines={3} />;
  if (crisisItems.status === 'error') {
    return (
      <div role="alert" className="flex flex-col gap-2 text-[14px] text-ink">
        <p className="font-semibold">{t('checkin.safety.loadError')}</p>
        <p>
          {t('checkin.safety.loadErrorHelp')}{' '}
          <Link to="/help" className="font-semibold underline">
            {t('checkin.safety.helpLink')}
          </Link>
        </p>
        <Button variant="outline" className="self-start" onClick={crisisItems.reload}>
          {t('common.error.retry')}
        </Button>
      </div>
    );
  }
  if (crisisItems.items.length === 0) {
    return (
      <p className="text-[14px] text-ink">
        {t('checkin.safety.empty')}{' '}
        <Link to="/help" className="font-semibold underline">
          {t('checkin.safety.helpLink')}
        </Link>
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {crisisItems.items.map((item) => (
        <li key={item.id} className="rounded-control bg-canvas px-3">
          <Checkbox
            id={`crisis-${item.id}`}
            label={item.label}
            checked={ticked.includes(item.id)}
            disabled={ticked.includes(item.id)}
            onChange={(on) => on && onTick(item.id)}
          />
        </li>
      ))}
    </ul>
  );
}

function SavedCard() {
  // Once saved, focus moves to the heading so screen reader and keyboard users hear the result
  // (ui-students item 11). It is a heading, not a control, so it shows no outline (data-route-focus).
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <Card className="flex flex-col gap-4">
      <Toast message={t('common.toast.saved')} />
      <Chip className="self-start">
        <Check aria-hidden="true" className="size-4" />
        {t('checkin.saved.chip')}
      </Chip>
      <h1
        ref={heading}
        tabIndex={-1}
        data-route-focus=""
        className="text-[24px] font-semibold leading-8 text-ink"
      >
        {t('checkin.saved.title')}
      </h1>
      <p role="status" className="text-base text-ink-muted">
        {t('checkin.saved.body')}
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <LinkButton to="/trends">{t('checkin.saved.trends')}</LinkButton>
        <LinkButton to="/resources" variant="outline">
          {t('checkin.saved.resources')}
        </LinkButton>
        <LinkButton to="/request" variant="outline">
          {t('checkin.saved.request')}
        </LinkButton>
      </div>
      <LinkButton to="/" variant="ghost" className="self-start">
        {t('checkin.saved.home')}
      </LinkButton>
    </Card>
  );
}
