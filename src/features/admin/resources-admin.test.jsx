import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { renderWithAuth, fakeAuth, ADMIN, AAL2 } from '../../test/renderWithAuth.jsx';
import { guidanceClient } from '../guidance/testClient.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { ResourceLibraryPage } = await import('./ResourceLibraryPage.jsx');
const { ResourceEditPage } = await import('./ResourceEditPage.jsx');

const RES = [
  {
    id: 'r1',
    title: 'Managing exam pressure',
    url: 'https://example.org/1',
    attributes: { school_work: 5, home_family: 1, future: 1, managing: 2 },
    verified_at: '2026-07-20T02:00:00Z',
    staff_accounts: { display_name: 'Guidance Associate (dev)' },
  },
  {
    id: 'r5',
    title: 'Sleep and routine',
    url: null,
    attributes: { school_work: 0, home_family: 0, future: 0, managing: 4 },
    verified_at: null,
    staff_accounts: null,
  },
];
function setup(resources = {}) {
  const { client, queries } = guidanceClient({
    rpc: { unpublish_resource: { data: null, error: null } },
    tables: {
      resources: (calls) => {
        const op = calls[0][0];
        if (op === 'insert' || op === 'update')
          return resources.write ?? { data: { id: 'r1' }, error: null };
        if (op === 'delete') return { data: [{ id: 'r1' }], error: null };
        if (calls.some((c) => c[0] === 'maybeSingle'))
          return {
            data: {
              id: 'r1',
              title: RES[0].title,
              url: RES[0].url,
              attributes: RES[0].attributes,
              verified_at: RES[0].verified_at,
              staff_accounts: RES[0].staff_accounts,
            },
            error: null,
          };
        return { data: RES, error: null };
      },
    },
  });
  mock.client = client;
  return { client, queries };
}

const auth = () => fakeAuth({ account: ADMIN, aal: AAL2 });
const routes = [
  <Route key="l" path="/admin/resources" element={<ResourceLibraryPage />} />,
  <Route key="n" path="/admin/resources/new" element={<ResourceEditPage />} />,
  <Route key="e" path="/admin/resources/:id" element={<ResourceEditPage />} />,
];

describe('ResourceLibraryPage (Fig 31)', () => {
  it('shows drafts and published resources with who approved them', async () => {
    const { queries } = setup();
    renderWithAuth(routes, { path: '/admin/resources', auth: auth() });
    const table = await screen.findByRole('table', { name: 'Resources' });
    expect(queries.resources[0].calls[0]).toEqual([
      'select',
      'id, title, url, attributes, verified_at, staff_accounts(display_name)',
    ]);
    const rows = within(table).getAllByRole('row').slice(1);
    expect(within(rows[0]).getByText('Guidance Associate (dev)')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Published')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Draft')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Managing')).toBeInTheDocument();
  });
});

describe('ResourceEditPage (Fig 32; D-07)', () => {
  it('a new draft saves title, url, and attributes only (Phase 15: no verifier)', async () => {
    const { queries } = setup();
    const user = userEvent.setup();
    renderWithAuth(routes, { path: '/admin/resources/new', auth: auth() });
    await user.type(await screen.findByLabelText('Title'), 'New guide');
    await user.click(screen.getByRole('button', { name: 'Save resource' }));
    expect(screen.getByText('At least one area must be above 0.')).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Future' })).getByRole('radio', { name: '4' }),
    );
    expect(screen.getByText('Resource vector: 0, 0, 4, 0')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save resource' }));
    expect(await screen.findByRole('table', { name: 'Resources' })).toBeInTheDocument();
    const insert = queries.resources.find((q) => q.calls[0][0] === 'insert');
    expect(insert.calls[0]).toEqual([
      'insert',
      {
        title: 'New guide',
        url: null,
        attributes: { school_work: 0, home_family: 0, future: 4, managing: 0 },
      },
    ]);
  });

  it('the administrator cannot publish: a new resource waits for the guidance office', async () => {
    setup();
    const user = userEvent.setup();
    renderWithAuth(routes, { path: '/admin/resources/new', auth: auth() });
    expect(
      await screen.findByText(
        'Draft. Students do not see it. The guidance office publishes it once they approve it.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('The guidance office can approve it only once it has a source URL.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Published' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Verified by')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Source URL'), 'http://example.org');
    await user.click(screen.getByRole('button', { name: 'Save resource' }));
    expect(screen.getByText('Enter a link that starts with https://')).toBeInTheDocument();
  });

  it('a link longer than 500 characters is refused before saving, not cut short (12 December)', async () => {
    const { queries } = setup();
    const user = userEvent.setup();
    renderWithAuth(routes, { path: '/admin/resources/new', auth: auth() });
    await user.type(await screen.findByLabelText('Title'), 'Long link');
    const url = screen.getByLabelText('Source URL');
    // Pasted, as a long link would be. Nothing cuts it short.
    await user.click(url);
    await user.paste(`https://example.org/${'a'.repeat(481)}`);
    expect(url.value).toHaveLength(501);
    await user.click(screen.getByRole('button', { name: 'Save resource' }));
    expect(screen.getByText('Use a link of 500 characters or fewer.')).toBeInTheDocument();
    expect((queries.resources ?? []).some((q) => q.calls[0][0] === 'insert')).toBe(false);
  });

  it('editing shows who approved it; take down asks, then calls unpublish_resource', async () => {
    const { client, queries } = setup();
    const user = userEvent.setup();
    renderWithAuth(routes, { path: '/admin/resources/r1', auth: auth() });
    expect(await screen.findByDisplayValue('Managing exam pressure')).toBeInTheDocument();
    expect(queries.resources[0].calls[0]).toEqual([
      'select',
      'id, title, url, attributes, verified_at, staff_accounts(display_name)',
    ]);
    expect(
      screen.getByText(/^Published\. Approved by Guidance Associate \(dev\) on /),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Saving a change sends it back to the guidance office for approval. Students do not see it until then.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Take down' }));
    const dialog = screen.getByRole('dialog', { name: 'Take this resource down?' });
    await user.click(within(dialog).getByRole('button', { name: 'Take down' }));
    expect(client.rpc).toHaveBeenCalledWith('unpublish_resource', { p_resource_id: 'r1' });
  });

  it('saving an edit sends only title, url, and attributes; delete asks first', async () => {
    const { queries } = setup();
    const user = userEvent.setup();
    renderWithAuth(routes, { path: '/admin/resources/r1', auth: auth() });
    await screen.findByDisplayValue('Managing exam pressure');
    await user.click(screen.getByRole('button', { name: 'Delete resource' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this resource?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Save resource' }));
    await screen.findByRole('table', { name: 'Resources' });
    const update = queries.resources.find((q) => q.calls[0][0] === 'update');
    expect(update.calls[0][1]).toEqual({
      title: 'Managing exam pressure',
      url: 'https://example.org/1',
      attributes: RES[0].attributes,
    });
    expect(update.calls[1]).toEqual(['eq', 'id', 'r1']);
  });
});
