// ui-cbf-visible (user request 2026-10-13): the existing rank-resources order is shown after a
// check-in (top 3), on the request-sent screen when the request came from the check-in's help offer
// (top 3), and on the student home (top 2). Order only: never a similarity, score, or band.
import { describe, it, expect, vi, beforeEach } from 'vitest';

// The one-question-per-screen check-in needs many clicks per test (timing only).
vi.setConfig({ testTimeout: 15000 });
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { renderWithAuth, fakeAuth, STUDENT_T2 } from '../../test/renderWithAuth.jsx';
import { createMockSupabase, queryResult } from '../../test/mockSupabase.js';
import { OKAY_ANSWERS, answerCheckin } from '../../test/answerCheckin.js';
import { HOTLINES } from '../../content/directory.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { CheckInPage } = await import('../checkin/CheckInPage.jsx');
const { clearDraft } = await import('../checkin/checkinDraft.js');
const { resetCrisisReport } = await import('../crisis/crisisReport.js');
const { LandingPage } = await import('../public/LandingPage.jsx');
const { RequestSentPage } = await import('../requests/RequestSentPage.jsx');

const UID = '11111111-1111-1111-1111-111111111111';
const ITEM = { id: 'aaaaaaa1-0000-4000-8000-000000000001', label: '[[GUIDANCE:crisis_item_1]]' };
const RANKED = [
  { id: 'r1', title: 'Managing exam pressure', url: 'https://example.org/1', area: 'school_work' },
  { id: 'r2', title: 'Problems at school', url: 'https://example.org/2', area: 'school_work' },
  { id: 'r3', title: 'Friendships', url: 'https://example.org/3', area: 'managing' },
  { id: 'r4', title: 'Young carers', url: 'https://example.org/4', area: 'home_family' },
];
const student = () =>
  fakeAuth({ account: STUDENT_T2, session: { user: { id: UID, email: 'x@example.test' } } });

/** rank-resources answers `ranking`; evaluate-checkin answers `prompt`. */
function setupClient({
  ranking = { basis: 'latest_checkin', resources: RANKED },
  prompt = null,
} = {}) {
  const c = createMockSupabase();
  c.from.mockImplementation((table) =>
    queryResult(
      table === 'checkins'
        ? { data: { id: '0f8fad5b-d9cb-469f-a165-70867728950e' }, error: null }
        : table === 'crisis_items'
          ? { data: [ITEM], error: null }
          : { data: [], error: null },
    ),
  );
  c.functions.invoke.mockImplementation(async (name) =>
    name === 'rank-resources' ? { data: ranking, error: null } : { data: { prompt }, error: null },
  );
  mock.client = c;
  return c;
}
const rankCalls = (c) => c.functions.invoke.mock.calls.filter(([n]) => n === 'rank-resources');

async function saveCheckin(user, answers = { ...OKAY_ANSWERS, c1: 'Very much' }) {
  await answerCheckin(user, answers);
  await user.click(screen.getByRole('button', { name: 'Save check-in' }));
}

const renderCheckin = () =>
  renderWithAuth(
    [
      <Route key="c" path="/check-in" element={<CheckInPage />} />,
      <Route key="x" path="/crisis" element={<p>crisis screen</p>} />,
    ],
    { path: '/check-in', auth: student() },
  );

beforeEach(() => {
  clearDraft();
  resetCrisisReport();
});

describe('Suggested for you after a check-in', () => {
  it('shows the top 3 guides in ranked order with the line and the link, and no numbers', async () => {
    const c = setupClient();
    const user = userEvent.setup();
    renderCheckin();
    expect(rankCalls(c)).toHaveLength(0); // not ranked before the check-in is saved
    await saveCheckin(user);
    await screen.findByRole('heading', { name: 'Your check-in is saved' });
    const section = await screen.findByRole('region', { name: 'Suggested for you' });
    expect(
      within(section)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Managing exam pressure', 'Problems at school', 'Friendships']);
    expect(within(section).getByText('Picked to match the check-in you just did.')).toBeVisible();
    expect(within(section).getByRole('link', { name: 'See all suggestions' })).toHaveAttribute(
      'href',
      '/resources',
    );
    expect(within(section).getAllByRole('link', { name: /Read guide/ })).toHaveLength(3);
    expect(section.textContent).not.toMatch(/\d+%|0\.\d|score|similar|band|P[123]/i);
    expect(rankCalls(c)).toHaveLength(1);
  });

  it('after a "doing well" check-in, shows the general list as "Guides to keep handy" (Phase 13)', async () => {
    const general = [...RANKED].sort((a, b) => a.title.localeCompare(b.title));
    const c = setupClient({ ranking: { basis: 'general', resources: general } });
    const user = userEvent.setup();
    renderCheckin();
    await saveCheckin(user, { mood: 'Very good' });
    await screen.findByRole('heading', { name: 'Your check-in is saved' });
    const section = await screen.findByRole('region', { name: 'Guides to keep handy' });
    expect(
      within(section)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Friendships', 'Managing exam pressure', 'Problems at school']);
    expect(within(section).getByText('Here whenever you want them.')).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Suggested for you' })).toBeNull();
    expect(screen.queryByText('Top match')).toBeNull();
    expect(c.functions.invoke).not.toHaveBeenCalledWith('evaluate-checkin', expect.anything());
  });

  it('waits for the help offer: suggestions show only after "Not now"', async () => {
    setupClient({ prompt: 'max_sev' });
    const user = userEvent.setup();
    renderCheckin();
    await saveCheckin(user);
    const dialog = await screen.findByRole('dialog');
    expect(screen.queryByRole('region', { name: 'Suggested for you' })).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Not now' }));
    expect(await screen.findByRole('region', { name: 'Suggested for you' })).toBeInTheDocument();
  });

  it('a crisis tick goes straight to /crisis and never asks for suggestions', async () => {
    const c = setupClient();
    const user = userEvent.setup();
    renderCheckin();
    await user.click(await screen.findByRole('checkbox', { name: ITEM.label }));
    expect(await screen.findByText('crisis screen')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Suggested for you' })).toBeNull();
    expect(rankCalls(c)).toHaveLength(0);
  });

  it('shows nothing extra when the ranking fails', async () => {
    const c = setupClient();
    c.functions.invoke.mockImplementation(async (name) =>
      name === 'rank-resources'
        ? { data: null, error: { message: 'down' } }
        : { data: { prompt: null }, error: null },
    );
    const user = userEvent.setup();
    renderCheckin();
    await saveCheckin(user);
    await screen.findByRole('heading', { name: 'Your check-in is saved' });
    await vi.waitFor(() => expect(rankCalls(c)).toHaveLength(1));
    expect(screen.queryByRole('region', { name: 'Suggested for you' })).toBeNull();
  });
});

describe('Suggested for you on the request-sent screen', () => {
  const sent = (fromCheckin) =>
    renderWithAuth(<Route path="/request/sent" element={<RequestSentPage />} />, {
      path: '/request/sent',
      auth: student(),
      state: {
        requestId: 'aaaaaaa1-0000-4000-8000-000000000009',
        createdAt: new Date().toISOString(),
        fromCheckin,
      },
    });

  it('shows the top 3 when the request came from the check-in help offer', async () => {
    setupClient();
    sent(true);
    const section = await screen.findByRole('region', { name: 'Suggested for you' });
    expect(within(section).getAllByRole('heading', { level: 3 })).toHaveLength(3);
  });

  it('shows none for a request sent from elsewhere', async () => {
    const c = setupClient();
    sent(false);
    await screen.findByRole('heading', { name: 'Your request was sent' });
    expect(screen.queryByRole('region', { name: 'Suggested for you' })).toBeNull();
    expect(rankCalls(c)).toHaveLength(0);
  });
});

describe('Suggested for you on the student home', () => {
  it('a student with a check-in sees the top 2 guides', async () => {
    setupClient();
    renderWithAuth(<Route path="/" element={<LandingPage />} />, { auth: student() });
    const section = await screen.findByRole('region', { name: 'Suggested for you' });
    expect(
      within(section)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Managing exam pressure', 'Problems at school']);
    expect(within(section).getByText('Picked to match your latest check-in.')).toBeVisible();
  });

  it('after a "doing well" check-in the home shows no row (nothing is matched; Phase 13)', async () => {
    const c = setupClient({ ranking: { basis: 'general', resources: RANKED } });
    renderWithAuth(<Route path="/" element={<LandingPage />} />, { auth: student() });
    await vi.waitFor(() => expect(rankCalls(c)).toHaveLength(1));
    expect(screen.queryByRole('region', { name: 'Suggested for you' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Guides to keep handy' })).toBeNull();
  });

  it('a student without a check-in sees no row', async () => {
    const c = setupClient({ ranking: { basis: 'none', resources: [] } });
    renderWithAuth(<Route path="/" element={<LandingPage />} />, { auth: student() });
    await vi.waitFor(() => expect(rankCalls(c)).toHaveLength(1));
    expect(screen.queryByRole('region', { name: 'Suggested for you' })).toBeNull();
  });

  it('a visitor who is not signed in never triggers the ranking', async () => {
    const c = setupClient();
    renderWithAuth(<Route path="/" element={<LandingPage />} />);
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('region', { name: 'Suggested for you' })).toBeNull();
    expect(rankCalls(c)).toHaveLength(0);
  });
});

describe('The 24/7 hotlines come before the guides, once (Dec 2026 Phase 4, decision 2)', () => {
  const HOTLINES_CARD = { name: 'Need help right now?' };
  const HELP_SECTION = { name: 'If you need help right now' };
  const comesBefore = (a, b) =>
    (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  // Decision 2 (2026-12-12): every hotline's Call link appears exactly once on the screen.
  const expectEachHotlineOnce = () => {
    expect(screen.getAllByRole('link', { name: /^Call / })).toHaveLength(HOTLINES.length);
    for (const h of HOTLINES)
      expect(screen.getAllByRole('link', { name: `Call ${h.name} at ${h.number}` })).toHaveLength(1);
  };
  const renderSent = (fromCheckin) =>
    renderWithAuth(<Route path="/request/sent" element={<RequestSentPage />} />, {
      path: '/request/sent',
      auth: student(),
      state: {
        requestId: 'aaaaaaa1-0000-4000-8000-000000000009',
        createdAt: new Date().toISOString(),
        fromCheckin,
      },
    });

  it('after a check-in', async () => {
    setupClient();
    const user = userEvent.setup();
    renderCheckin();
    await saveCheckin(user);
    const section = await screen.findByRole('region', { name: 'Suggested for you' });
    const hotlines = screen.getByRole('complementary', HOTLINES_CARD);
    expect(within(hotlines).getAllByRole('link', { name: /^Call / }).length).toBeGreaterThan(0);
    expect(comesBefore(hotlines, section)).toBe(true);
    expectEachHotlineOnce();
  });

  it('on the request-sent screen: one hotline card, above the guides', async () => {
    setupClient();
    renderSent(true);
    const section = await screen.findByRole('region', { name: 'Suggested for you' });
    expect(comesBefore(screen.getByRole('complementary', HOTLINES_CARD), section)).toBe(true);
    expectEachHotlineOnce();
  });

  it('on the request-sent screen with no guides, the hotline card still shows, once', async () => {
    setupClient();
    renderSent(false);
    await screen.findByRole('heading', { name: 'Your request was sent' });
    expect(screen.getByRole('complementary', HOTLINES_CARD)).toBeVisible();
    expectEachHotlineOnce();
  });

  it('on the student home: the help section moves above the guides, with no second card', async () => {
    setupClient();
    renderWithAuth(<Route path="/" element={<LandingPage />} />, { auth: student() });
    const section = await screen.findByRole('region', { name: 'Suggested for you' });
    const help = screen.getByRole('complementary', HELP_SECTION);
    expect(comesBefore(help, section)).toBe(true);
    expect(screen.queryByRole('complementary', HOTLINES_CARD)).toBeNull();
    expectEachHotlineOnce();
  });

  it('on the student home with no check-in, the hotlines still show once, at the top', async () => {
    const c = setupClient({ ranking: { basis: 'none', resources: [] } });
    renderWithAuth(<Route path="/" element={<LandingPage />} />, { auth: student() });
    await vi.waitFor(() => expect(rankCalls(c)).toHaveLength(1));
    const help = screen.getByRole('complementary', HELP_SECTION);
    expect(comesBefore(help, screen.getByRole('heading', { name: "How's today, honestly?" }))).toBe(
      true,
    );
    expectEachHotlineOnce();
  });

  it("a visitor's home is unchanged: the help section stays lower down, once", async () => {
    setupClient();
    renderWithAuth(<Route path="/" element={<LandingPage />} />);
    const help = await screen.findByRole('complementary', HELP_SECTION);
    expect(comesBefore(screen.getByRole('heading', { name: 'How HingaWeb works' }), help)).toBe(
      true,
    );
    expectEachHotlineOnce();
  });
});
