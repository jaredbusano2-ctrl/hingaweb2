import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { renderWithAuth, fakeAuth, STUDENT_T2 } from '../../test/renderWithAuth.jsx';
import { createMockSupabase, queryResult } from '../../test/mockSupabase.js';
import { HOTLINES } from '../../content/directory.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { ResourcesPage } = await import('./ResourcesPage.jsx');

const UID = '11111111-1111-1111-1111-111111111111';
const auth = () =>
  fakeAuth({ account: STUDENT_T2, session: { user: { id: UID, email: 'x@example.test' } } });
const RANKED = [
  {
    id: 'r2',
    title: 'Talking to family about money worries',
    url: 'https://example.org/2',
    area: 'home_family',
  },
  { id: 'r1', title: 'Managing exam pressure', url: 'https://example.org/1', area: 'school_work' },
  {
    id: 'r3',
    title: 'When everything feels like too much',
    url: 'https://example.org/3',
    area: 'managing',
  },
];

function setup(...results) {
  const c = createMockSupabase();
  for (const r of results) c.functions.invoke.mockResolvedValueOnce(r);
  c.from.mockImplementation(() => queryResult({ data: null, error: null }));
  mock.client = c;
  return c;
}
const renderPage = () =>
  renderWithAuth(<Route path="/resources" element={<ResourcesPage />} />, {
    path: '/resources',
    auth: auth(),
  });
// The ranked guides, named by the page title. Since Dec 2026 Phase 4 the hotline list sits above it.
const GUIDES = { name: 'Suggested for you' };
const HOTLINES_CARD = { name: 'Need help right now?' };

describe('ResourcesPage (Fig 13; 2.1.5.1.5)', () => {
  it('asks the server to rank and shows guides in that order, with no number', async () => {
    const c = setup({ data: { basis: 'latest_checkin', resources: RANKED }, error: null });
    renderPage();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Suggested for you' }),
    ).toBeInTheDocument();
    const list = await screen.findByRole('list', GUIDES);
    expect(
      within(list)
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toEqual(RANKED.map((r) => r.title));
    expect(c.functions.invoke).toHaveBeenCalledWith('rank-resources', { body: {} });
    // ui-cbf-visible (user request 2026-10-13): "Top match" is now allowed; numbers never are.
    expect(list.textContent).not.toMatch(/\d+%|0\.\d|score|similar|band/i);
    expect(
      screen.getByText(
        'Chosen by matching your latest check-in to the topics of each guide. You are never compared to other students.',
      ),
    ).toBeInTheDocument();
  });

  it('filters by area and keeps the ranked order', async () => {
    setup({ data: { basis: 'latest_checkin', resources: RANKED }, error: null });
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('list', GUIDES);
    await user.click(screen.getByRole('radio', { name: 'School work' }));
    expect(
      within(screen.getByRole('list', GUIDES))
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toEqual(['Managing exam pressure']);
    await user.click(screen.getByRole('radio', { name: 'Future' }));
    expect(screen.getByText('No suggested guides on this topic')).toBeInTheDocument();
  });

  it('on All, marks the first three guides "Top match" and says the first guides match best', async () => {
    const four = [
      ...RANKED,
      { id: 'r4', title: 'Friendships', url: 'https://example.org/4', area: 'managing' },
    ];
    setup({ data: { basis: 'latest_checkin', resources: four }, error: null });
    const user = userEvent.setup();
    renderPage();
    const items = within(await screen.findByRole('list', GUIDES)).getAllByRole('listitem');
    expect(items.map((li) => within(li).queryByText('Top match') != null)).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(
      screen.getByText('The first guides match your latest check-in best.'),
    ).toBeInTheDocument();
    // A topic tab keeps the ranked order within that topic and drops the chip.
    await user.click(screen.getByRole('radio', { name: 'Managing' }));
    expect(
      within(screen.getByRole('list', GUIDES))
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toEqual(['When everything feels like too much', 'Friendships']);
    expect(screen.queryByText('Top match')).toBeNull();
  });

  it('records an owner-only view when a guide is opened', async () => {
    const c = setup({ data: { basis: 'latest_checkin', resources: RANKED }, error: null });
    const user = userEvent.setup();
    renderPage();
    const link = (await screen.findAllByRole('link', { name: /Read/ }))[0];
    link.addEventListener('click', (e) => e.preventDefault());
    await user.click(link);
    expect(c.from).toHaveBeenCalledWith('resource_views');
    const q = c.from.mock.results.find(
      (r, i) => c.from.mock.calls[i][0] === 'resource_views',
    ).value;
    expect(q.calls).toEqual([['insert', { student_id: UID, resource_id: 'r2' }]]);
  });

  it('after a "doing well" check-in, lists the general guides with no "Top match" (Phase 13)', async () => {
    const general = [...RANKED].sort((a, b) => a.title.localeCompare(b.title));
    setup({ data: { basis: 'general', resources: general }, error: null });
    renderPage();
    const list = await screen.findByRole('list', GUIDES);
    expect(
      within(list)
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toEqual(general.map((r) => r.title));
    expect(
      screen.getByText(
        'Your latest check-in said you are doing well, so these guides are not matched to it.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Top match')).toBeNull();
    expect(screen.queryByText('The first guides match your latest check-in best.')).toBeNull();
  });

  it('with no check-in yet, points to a check-in and the unranked guides', async () => {
    setup({ data: { basis: 'none', resources: [] }, error: null });
    renderPage();
    expect(
      await screen.findByText('Do a check-in to get guides picked for you.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('list', GUIDES)).toBeNull(); // no unranked list posing as suggestions
    expect(screen.getByRole('complementary', HOTLINES_CARD)).toBeInTheDocument(); // Phase 4
    expect(screen.queryByText('The first guides match your latest check-in best.')).toBeNull();
    expect(screen.getByRole('link', { name: 'Start a check-in' })).toHaveAttribute(
      'href',
      '/check-in',
    );
    expect(screen.getByRole('link', { name: 'Browse all guides' })).toHaveAttribute(
      'href',
      '/guides',
    );
  });

  it('empty library and error states', async () => {
    setup(
      { data: null, error: { message: 'down' } },
      { data: { basis: 'latest_checkin', resources: [] }, error: null },
    );
    const user = userEvent.setup();
    renderPage();
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByRole('complementary', HOTLINES_CARD)).toBeInTheDocument(); // Phase 4
    await user.click(retry);
    expect(await screen.findByText('No guides have been published yet')).toBeInTheDocument();
  });

  it('shows the 24/7 hotlines above the ranked guides, even before the ranking answers (Dec 2026 Phase 4)', async () => {
    setup({ data: { basis: 'latest_checkin', resources: RANKED }, error: null });
    renderPage();
    // Static: on screen at once, while the server is still ranking.
    const hotlines = screen.getByRole('complementary', HOTLINES_CARD);
    expect(within(hotlines).getAllByRole('link', { name: /^Call / })).toHaveLength(HOTLINES.length);
    const list = await screen.findByRole('list', GUIDES);
    expect(hotlines.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByRole('complementary', HOTLINES_CARD)).toHaveLength(1);
  });

  it('the closing card asks for support without promising a session (D-20)', async () => {
    setup({ data: { basis: 'latest_checkin', resources: RANKED }, error: null });
    renderPage();
    await screen.findByRole('list', GUIDES);
    expect(
      screen.getByRole('link', { name: 'Ask the guidance office for support' }),
    ).toHaveAttribute('href', '/request');
    expect(document.body.textContent).not.toMatch(
      /private session|scheduled|counselors are available/i,
    );
  });
});
