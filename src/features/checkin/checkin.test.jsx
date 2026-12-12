import { describe, it, expect, vi, beforeEach } from 'vitest';

// The one-question-per-screen check-in needs many clicks per test; 5 s is too tight when the whole
// suite runs at once (timing only, no expectation changed).
vi.setConfig({ testTimeout: 15000 });
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { renderWithAuth, fakeAuth, STUDENT_T2 } from '../../test/renderWithAuth.jsx';
import { createMockSupabase, queryResult } from '../../test/mockSupabase.js';
import { OKAY_ANSWERS, answerCheckin } from '../../test/answerCheckin.js';
import { checkinSteps } from '../../config/checkin-items.js';
import { checkinCopy } from '../../copy/en/checkin.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { CheckInPage } = await import('./CheckInPage.jsx');
const { clearDraft, saveDraft } = await import('./checkinDraft.js');
const { resetCrisisReport } = await import('../crisis/crisisReport.js');

const UID = '11111111-1111-1111-1111-111111111111';
const CHECKIN_ID = '0f8fad5b-d9cb-469f-a165-70867728950e';
const ITEMS = [
  { id: 'aaaaaaa1-0000-4000-8000-000000000001', label: '[[GUIDANCE:crisis_item_1]]' },
  { id: 'aaaaaaa1-0000-4000-8000-000000000002', label: '[[GUIDANCE:crisis_item_2]]' },
];
const auth = () =>
  fakeAuth({ account: STUDENT_T2, session: { user: { id: UID, email: 'x@example.test' } } });

let queries;
function setupClient({
  checkin = { data: { id: CHECKIN_ID }, error: null },
  prompt = null,
  fnError = null,
  items = { data: ITEMS, error: null },
} = {}) {
  queries = { checkins: [], prompt_events: [], crisis_events: [], crisis_items: [] };
  const client = createMockSupabase();
  client.from.mockImplementation((table) => {
    const result =
      table === 'checkins'
        ? checkin
        : table === 'crisis_items'
          ? items
          : { data: null, error: null };
    const q = queryResult(result);
    queries[table].push(q);
    return q;
  });
  client.functions.invoke.mockResolvedValue(
    fnError ? { data: null, error: fnError } : { data: { prompt }, error: null },
  );
  mock.client = client;
  return client;
}

function renderPage(path = '/check-in') {
  return renderWithAuth(
    [
      <Route key="c" path="/check-in" element={<CheckInPage />} />,
      <Route key="x" path="/crisis" element={<p>crisis screen</p>} />,
      <Route key="r" path="/request" element={<RequestProbe />} />,
    ],
    { path, auth: auth() },
  );
}

function RequestProbe() {
  return <p>request screen</p>;
}

// One question per screen (ui-interactive Part 2; Phase 13 order: mood, the concerns, coping,
// stress, the safety step, the note, then (Dec 2026 Phase 3) the review and Save).
const answerAll = (user, answers = OKAY_ANSWERS) => answerCheckin(user, answers);
const next = (user) => user.click(screen.getByRole('button', { name: 'Next' }));
const back = (user) => user.click(screen.getByRole('button', { name: 'Back' }));

beforeEach(() => {
  clearDraft();
  resetCrisisReport();
});

describe('CheckInPage (Fig 11; 2.1.5.1.3)', () => {
  it('asks mood first, then the concerns, coping, stress, a safety step, the note, the review, and shows the explicit crisis items', async () => {
    setupClient();
    renderPage();
    expect(
      screen.getByRole('heading', { level: 1, name: 'How have things been?' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Private to your account • Staff cannot browse your check-ins'),
    ).toBeInTheDocument();
    // One question per screen: read each step's question, then press Next.
    const user = userEvent.setup();
    const legends = [];
    for (let i = 0; i < 6; i += 1) {
      const id = screen.getByRole('radiogroup').getAttribute('aria-labelledby');
      legends.push(document.getElementById(id).textContent);
      if (i >= 1 && i <= 3) {
        expect(
          screen.getByText('What is taking up the most space for you right now?'),
        ).toBeInTheDocument();
      }
      if (i === 4) {
        expect(
          screen.getByText('Answer honestly. There is no right answer here.'),
        ).toBeInTheDocument();
      }
      await next(user);
    }
    expect(legends).toEqual([
      '1. How are you feeling?',
      '2. School work and academic pressure has been affecting me.',
      '3. Things at home, family, or money have been affecting me.',
      '4. Worries about graduating, college, or my future have been affecting me.',
      '5. I have been able to manage what I am carrying.',
      '6. How stressed have you felt today?',
    ]);
    expect(
      screen.getByRole('heading', { name: 'One more thing before you finish' }),
    ).toBeInTheDocument();
    await next(user);
    expect(screen.getByLabelText('Optional note')).toBeInTheDocument();
    expect(
      screen.getByText('This is stored as you write it. Nothing reads it or analyses it.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save check-in' })).not.toBeInTheDocument();
    await next(user);
    expect(
      screen.getByRole('heading', { name: 'Check your answers before you save' }),
    ).toHaveFocus();
    expect(await screen.findByLabelText('[[GUIDANCE:crisis_item_1]]')).not.toBeChecked();
    expect(queries.crisis_items[0].calls).toEqual([
      ['select', 'id, label'],
      ['eq', 'is_active', true],
      ['order', 'label', { ascending: true }],
    ]);
  });

  it('keeps Save disabled until all six are answered', async () => {
    setupClient();
    const user = userEvent.setup();
    renderPage();
    // Skip to the review without answering (6 questions, the safety step, the note): Save is there
    // but disabled, and the review says which are not answered.
    for (let i = 0; i < 8; i += 1) await next(user);
    expect(screen.getByRole('button', { name: 'Save check-in' })).toBeDisabled();
    expect(
      screen.getByText('Answer questions 1 to 6 to save. The note is optional.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Not answered')).toHaveLength(6);
    for (let i = 0; i < 8; i += 1) await back(user);
    await answerAll(user);
    expect(screen.getByRole('button', { name: 'Save check-in' })).toBeEnabled();
  });

  it('writes stored values (C4 reversed), a null note when blank, then asks only for the prompt type', async () => {
    const client = setupClient({ prompt: null });
    const user = userEvent.setup();
    renderPage();
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    expect(
      await screen.findByRole('heading', { name: 'Your check-in is saved' }),
    ).toBeInTheDocument();
    expect(queries.checkins[0].calls).toEqual([
      ['insert', { student_id: UID, note: null, c1: 1, c2: 1, c3: 1, c4: 1, mood: 3, stress: 2 }],
      ['select', 'id'],
      ['single'],
    ]);
    expect(client.functions.invoke).toHaveBeenCalledWith('evaluate-checkin', {
      body: { checkin_id: CHECKIN_ID },
    });
    expect(
      screen.getByText('Only you can see it. Nothing was sent to the guidance office.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('stores the note exactly as written', async () => {
    setupClient();
    const user = userEvent.setup();
    renderPage();
    await answerAll(user);
    await back(user); // the note
    await user.type(screen.getByLabelText('Optional note'), '  my own words  ');
    await next(user); // the review
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    await screen.findByRole('heading', { name: 'Your check-in is saved' });
    expect(queries.checkins[0].calls[0][1].note).toBe('  my own words  ');
  });

  it('on a failed save says so, shows no success, and keeps the answers', async () => {
    setupClient({ checkin: { data: null, error: { message: 'x' } } });
    const user = userEvent.setup();
    renderPage();
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    expect(
      await screen.findByText(
        'Your check-in was not saved. Check your connection and try again. Your answers are still here.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Your check-in is saved')).not.toBeInTheDocument();
    await back(user); // the note
    await back(user); // the safety step
    await back(user); // stress
    expect(screen.getByRole('radio', { name: 'A little' })).toHaveAttribute('aria-checked', 'true');
    expect(mock.client.functions.invoke).not.toHaveBeenCalled();
  });

  it('shows the saved state (no prompt) when the prompt check cannot run', async () => {
    setupClient({ fnError: { message: 'down' } });
    const user = userEvent.setup();
    renderPage();
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    expect(
      await screen.findByRole('heading', { name: 'Your check-in is saved' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Ask the guidance office for support' }),
    ).toHaveAttribute('href', '/request');
  });
});

describe('Prompt dialog (Fig 15; 2.1.5.1.7; D-13)', () => {
  it('asks with two equal buttons and cannot be closed any other way', async () => {
    setupClient({ prompt: 'max_sev' });
    const user = userEvent.setup();
    renderPage();
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Would you like to send this to the guidance office?',
    });
    expect(
      within(dialog).getByRole('button', { name: 'Continue to send a request' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Not now' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'If you choose Not now, nobody is told. Only you can see that you chose it.',
      ),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(dialog.textContent).not.toMatch(/score|priority|max_sev|gray/i);
  });

  it('Not now records an owner-only dismissal, then shows the saved state', async () => {
    setupClient({ prompt: 'gray_zone' });
    const user = userEvent.setup();
    renderPage();
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    await user.click(await screen.findByRole('button', { name: 'Not now' }));
    expect(
      await screen.findByRole('heading', { name: 'Your check-in is saved' }),
    ).toBeInTheDocument();
    expect(queries.prompt_events[0].calls).toEqual([
      [
        'insert',
        { student_id: UID, checkin_id: CHECKIN_ID, type: 'gray_zone', outcome: 'dismissed' },
      ],
    ]);
  });

  it('Continue opens the request screen and sends nothing by itself', async () => {
    setupClient({ prompt: 'max_sev' });
    const user = userEvent.setup();
    renderPage();
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    await user.click(await screen.findByRole('button', { name: 'Continue to send a request' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/request');
    expect(queries.prompt_events).toHaveLength(0);
  });
});

describe('Crisis items (2.1.6.1.6; Table 13)', () => {
  it('opens the crisis screen at once and sends only student_id and trigger_item_id', async () => {
    setupClient();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByLabelText('[[GUIDANCE:crisis_item_2]]'));
    expect(screen.getByTestId('location')).toHaveTextContent('/crisis');
    await waitFor(() => expect(queries.crisis_events).toHaveLength(1));
    expect(queries.crisis_events[0].calls).toEqual([
      ['insert', { student_id: UID, trigger_item_id: ITEMS[1].id }],
    ]);
  });

  it('keeps the answers and the ticked item when the student comes back', async () => {
    setupClient();
    const user = userEvent.setup();
    const first = renderPage();
    await next(user); // question 2
    await user.click(
      within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'Quite a lot' }),
    );
    for (let i = 0; i < 6; i += 1) await next(user); // questions 3-6, the safety step, the note
    await user.type(screen.getByLabelText('Optional note'), 'draft');
    await user.click(await screen.findByLabelText('[[GUIDANCE:crisis_item_1]]'));
    first.unmount();
    renderPage();
    // Back on the same step, with the note kept.
    expect(screen.getByLabelText('Optional note')).toHaveValue('draft');
    for (let i = 0; i < 6; i += 1) await back(user); // question 2
    expect(
      within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'Quite a lot' }),
    ).toHaveAttribute('aria-checked', 'true');
    const box = await screen.findByLabelText('[[GUIDANCE:crisis_item_1]]');
    expect(box).toBeChecked();
    expect(box).toBeDisabled();
  });

  it('stay on the safety step and on every other step, both paths', async () => {
    setupClient();
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'Good' }));
    expect(await screen.findByLabelText('[[GUIDANCE:crisis_item_1]]')).toBeInTheDocument();
    await next(user); // the note, doing well
    expect(screen.getByLabelText('[[GUIDANCE:crisis_item_1]]')).toBeInTheDocument();
  });

  it('when the items cannot load, points to Where to get help', async () => {
    setupClient({ items: { data: null, error: { message: 'x' } } });
    renderPage();
    expect(await screen.findByText('These could not load.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Where to get help' })).toHaveAttribute(
      'href',
      '/help',
    );
  });
});

describe('Rizalian Wellness Check branching (Phase 13; 2.1.3.11)', () => {
  const stages = () =>
    within(screen.getByRole('list', { name: 'Check-in steps' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent.replace(/^\d/, ''));

  it('shows a labeled stepper: Feeling, Concerns, Safety, Note, Review, with the current stage marked', async () => {
    setupClient();
    const user = userEvent.setup();
    renderPage();
    expect(stages()).toEqual(['Feeling', 'Concerns', 'Safety', 'Note', 'Review']);
    const current = () =>
      within(screen.getByRole('list', { name: 'Check-in steps' }))
        .getAllByRole('listitem')
        .find((li) => li.getAttribute('aria-current') === 'step').textContent;
    expect(current()).toMatch(/Feeling$/);
    await next(user);
    expect(current()).toMatch(/Concerns$/);
    for (let i = 0; i < 5; i += 1) await next(user);
    expect(current()).toMatch(/Safety$/);
  });

  it('"Good" goes straight to an encouraging note step and saves mood only, with no prompt check', async () => {
    const client = setupClient();
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'Good' }));
    expect(stages()).toEqual(['Feeling', 'Note', 'Review']);
    expect(screen.getByText('1 of 1 answered')).toHaveAttribute('role', 'status');
    await next(user);
    expect(screen.getByRole('heading', { name: 'Glad you are doing well.' })).toHaveFocus();
    expect(screen.getByLabelText('Optional note')).toBeInTheDocument();
    await next(user); // the review
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    expect(
      await screen.findByRole('heading', { name: 'Your check-in is saved' }),
    ).toBeInTheDocument();
    expect(queries.checkins[0].calls[0]).toEqual([
      'insert',
      { student_id: UID, note: null, mood: 4 },
    ]);
    // Nothing is scored, so nothing is evaluated; only the general guide list is asked for.
    expect(client.functions.invoke).not.toHaveBeenCalledWith('evaluate-checkin', expect.anything());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('switching to "Very good" after answering the concerns saves mood only', async () => {
    setupClient();
    const user = userEvent.setup();
    renderPage();
    await answerAll(user); // full path, now on the review
    for (let i = 0; i < 8; i += 1) await back(user); // back to mood
    await user.click(
      within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'Very good' }),
    );
    await next(user); // the note
    await next(user); // the review
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    await screen.findByRole('heading', { name: 'Your check-in is saved' });
    expect(queries.checkins[0].calls[0][1]).toEqual({ student_id: UID, note: null, mood: 5 });
  });

  it('"Okay" or lower asks everything and saves all six', async () => {
    setupClient();
    const user = userEvent.setup();
    renderPage();
    await answerAll(user, { ...OKAY_ANSWERS, mood: 'Low' });
    expect(screen.getByText('6 of 6 answered')).toHaveAttribute('role', 'status');
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    await screen.findByRole('heading', { name: 'Your check-in is saved' });
    expect(Object.keys(queries.checkins[0].calls[0][1]).sort()).toEqual(
      ['c1', 'c2', 'c3', 'c4', 'mood', 'note', 'stress', 'student_id'].sort(),
    );
    expect(queries.checkins[0].calls[0][1].mood).toBe(2);
  });
});

describe('Review before saving (Dec 2026 Phase 3)', () => {
  const reviewHeading = () =>
    screen.getByRole('heading', { name: 'Check your answers before you save' });
  // Each review row: the question (or "Your note") and what the student chose, as shown.
  const rows = () =>
    screen
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling.firstChild.textContent]);

  it('lists each answer as tapped and the note, each with an Edit button; Save is only here', async () => {
    setupClient();
    const user = userEvent.setup();
    renderPage();
    await answerAll(user);
    expect(reviewHeading()).toHaveFocus();
    expect(rows()).toEqual([
      ['1. How are you feeling?', 'Okay'],
      ['2. School work and academic pressure has been affecting me.', 'Not at all'],
      ['3. Things at home, family, or money have been affecting me.', 'Not at all'],
      ['4. Worries about graduating, college, or my future have been affecting me.', 'Not at all'],
      // C4 as tapped ("Very much"), not the stored value (1)
      ['5. I have been able to manage what I am carrying.', 'Very much'],
      ['6. How stressed have you felt today?', 'A little'],
      ['Your note', 'No note'],
    ]);
    for (let n = 1; n <= 6; n += 1) {
      expect(screen.getByRole('button', { name: `Edit question ${n}` })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Edit your note' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save check-in' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    expect(queries.checkins).toHaveLength(0); // nothing is written until Save
  });

  it('Edit opens that step, "Back to review" returns, and Save writes the changed answers', async () => {
    setupClient();
    const user = userEvent.setup();
    renderPage();
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Edit question 3' }));
    const group = screen.getByRole('radiogroup');
    expect(group).toHaveAttribute('aria-labelledby', 'c2-legend');
    await user.click(within(group).getByRole('radio', { name: 'Quite a lot' }));
    // Every question is still answered, so the way on is straight back to the review.
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to review' }));
    expect(reviewHeading()).toHaveFocus();
    expect(rows()[2]).toEqual([
      '3. Things at home, family, or money have been affecting me.',
      'Quite a lot',
    ]);
    await user.click(screen.getByRole('button', { name: 'Edit your note' }));
    await user.type(screen.getByLabelText('Optional note'), 'mine');
    await user.click(screen.getByRole('button', { name: 'Back to review' }));
    expect(rows()[6]).toEqual(['Your note', 'mine']);
    await user.click(screen.getByRole('button', { name: 'Save check-in' }));
    await screen.findByRole('heading', { name: 'Your check-in is saved' });
    expect(queries.checkins[0].calls[0][1]).toMatchObject({ c2: 4, note: 'mine' });
  });

  it('a first answer changed from the review that adds questions walks through them first', async () => {
    setupClient();
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'Good' }));
    await next(user); // the note
    await next(user); // the review
    expect(rows()).toEqual([
      ['1. How are you feeling?', 'Good'],
      ['Your note', 'No note'],
    ]);
    await user.click(screen.getByRole('button', { name: 'Edit question 1' }));
    await user.click(within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'Low' }));
    // Five more questions now: Next goes through them, and "Back to review" waits until all of
    // them are answered.
    expect(screen.queryByRole('button', { name: 'Back to review' })).not.toBeInTheDocument();
    for (const column of ['c1', 'c2', 'c3', 'c4', 'stress']) {
      await next(user);
      await user.click(
        within(screen.getByRole('radiogroup')).getByRole('radio', { name: OKAY_ANSWERS[column] }),
      );
    }
    await user.click(screen.getByRole('button', { name: 'Back to review' }));
    expect(rows()).toHaveLength(7);
    expect(rows()[0]).toEqual(['1. How are you feeling?', 'Low']);
    expect(screen.getByRole('button', { name: 'Save check-in' })).toBeEnabled();
  });
});

describe('Crisis items open the hotline screen at once from every step (Dec 2026 Phase 3)', () => {
  const OKAY = { mood: 3, c1: 1, c2: 1, c3: 1, c4: 5, stress: 2 };
  const DOING_WELL = { mood: 4 };
  const cases = [
    ...checkinSteps(OKAY).map((s, i) => ['the longer path', OKAY, i, s.stage]),
    ...checkinSteps(DOING_WELL).map((s, i) => ['the doing-well path', DOING_WELL, i, s.stage]),
  ];

  it('covers every step of both paths, the review included', () => {
    expect(cases.map((c) => c[3])).toEqual([
      ...['feeling', 'concerns', 'concerns', 'concerns', 'concerns', 'concerns'],
      ...['safety', 'note', 'review'],
      ...['feeling', 'note', 'review'],
    ]);
  });

  it.each(cases)('%s, step %i (%s)', async (_path, answers, step, stage) => {
    setupClient();
    saveDraft(UID, { answers, note: '', ticked: [], step });
    const user = userEvent.setup();
    renderPage();
    const current = within(screen.getByRole('list', { name: 'Check-in steps' }))
      .getAllByRole('listitem')
      .find((li) => li.getAttribute('aria-current') === 'step');
    expect(current.textContent).toMatch(new RegExp(`${checkinCopy.stages[stage]}$`));
    await user.click(await screen.findByLabelText('[[GUIDANCE:crisis_item_1]]'));
    expect(screen.getByTestId('location')).toHaveTextContent('/crisis');
    await waitFor(() => expect(queries.crisis_events).toHaveLength(1));
    expect(queries.crisis_events[0].calls).toEqual([
      ['insert', { student_id: UID, trigger_item_id: ITEMS[0].id }],
    ]);
  });
});
