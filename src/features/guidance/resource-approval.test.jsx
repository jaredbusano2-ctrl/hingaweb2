import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { renderWithAuth, fakeAuth, GUIDANCE, AAL2 } from '../../test/renderWithAuth.jsx';
import { guidanceClient } from './testClient.js';

const mock = vi.hoisted(() => ({ client: null }));
vi.mock('../../lib/supabase.js', () => ({
  get supabase() {
    return mock.client;
  },
}));
const { ResourceApprovalPage } = await import('./ResourceApprovalPage.jsx');

const PUBLISHED = {
  id: 'r1',
  title: 'Managing exam pressure',
  url: 'https://example.org/1',
  attributes: { school_work: 5, home_family: 1, future: 1, managing: 2 },
  verified_at: '2026-07-20T02:00:00Z',
  staff_accounts: { display_name: 'Guidance Associate (dev)' },
};
const DRAFT = {
  id: 'r2',
  title: 'Sleep and routine',
  url: 'https://example.org/2',
  attributes: { school_work: 0, home_family: 0, future: 0, managing: 4 },
  verified_at: null,
  staff_accounts: null,
};
const NO_LINK = { ...DRAFT, id: 'r3', title: 'Talking to a friend', url: null };

function setup({ list = [PUBLISHED, DRAFT, NO_LINK], rpc = {} } = {}) {
  const { client, queries } = guidanceClient({
    tables: { resources: { data: list, error: null } },
    rpc,
  });
  mock.client = client;
  renderWithAuth(<Route path="/staff/resources" element={<ResourceApprovalPage />} />, {
    path: '/staff/resources',
    auth: fakeAuth({ account: GUIDANCE, aal: AAL2 }),
  });
  return { client, queries };
}

const section = (name) => screen.getByRole('heading', { name }).closest('section');

describe('ResourceApprovalPage (Phase 15: the guidance office approves resources)', () => {
  it('lists drafts waiting for approval and published resources with their approver', async () => {
    const { queries } = setup();
    expect(
      await screen.findByRole('heading', { name: 'Resources for students' }),
    ).toBeInTheDocument();
    expect(queries.resources[0].calls[0]).toEqual([
      'select',
      'id, title, url, attributes, verified_at, staff_accounts(display_name)',
    ]);
    const waiting = section('Waiting for approval (2)');
    expect(within(waiting).getByText('Sleep and routine')).toBeInTheDocument();
    expect(within(waiting).getAllByRole('button', { name: 'Approve and publish' })).toHaveLength(1);
    expect(
      within(waiting).getByText(
        'Needs a source URL from the administrator before it can be approved.',
      ),
    ).toBeInTheDocument();
    const published = section('Published (1)');
    expect(within(published).getByText(/Approved by Guidance Associate \(dev\) on/)).toBeVisible();
    expect(within(published).getByRole('link', { name: /Open the source/ })).toHaveAttribute(
      'href',
      'https://example.org/1',
    );
  });

  it('publishes through publish_resource after asking, then reloads', async () => {
    const { client, queries } = setup({ rpc: { publish_resource: { data: 'x', error: null } } });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Approve and publish' }));
    const dialog = screen.getByRole('dialog', { name: 'Publish this resource?' });
    expect(within(dialog).getByText(/You have checked "Sleep and routine"/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Approve and publish' }));
    expect(client.rpc).toHaveBeenCalledWith('publish_resource', { p_resource_id: 'r2' });
    expect(await screen.findByText('"Sleep and routine" is published.')).toBeInTheDocument();
    expect(queries.resources).toHaveLength(2);
  });

  it('withdraws approval through unpublish_resource', async () => {
    const { client } = setup({ rpc: { unpublish_resource: { data: null, error: null } } });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Withdraw approval' }));
    const dialog = screen.getByRole('dialog', { name: 'Withdraw approval?' });
    await user.click(within(dialog).getByRole('button', { name: 'Withdraw approval' }));
    expect(client.rpc).toHaveBeenCalledWith('unpublish_resource', { p_resource_id: 'r1' });
    expect(
      await screen.findByText('Approval withdrawn for "Managing exam pressure".'),
    ).toBeInTheDocument();
  });

  it('keeps the dialog open with a message when publishing fails', async () => {
    setup({ rpc: { publish_resource: { data: null, error: { code: '42501' } } } });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Approve and publish' }));
    const dialog = screen.getByRole('dialog', { name: 'Publish this resource?' });
    await user.click(within(dialog).getByRole('button', { name: 'Approve and publish' }));
    expect(
      await within(dialog).findByText('The resource was not published. Try again.'),
    ).toBeInTheDocument();
  });

  it('shows both empty states', async () => {
    setup({ list: [] });
    expect(await screen.findByText('Nothing is waiting for approval.')).toBeInTheDocument();
    expect(screen.getByText('No resources are published yet.')).toBeInTheDocument();
  });
});
