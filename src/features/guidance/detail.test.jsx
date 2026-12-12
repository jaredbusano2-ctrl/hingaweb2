import { describe, it, expect, vi } from 'vitest';
import { StrictMode } from 'react';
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
const { RequestDetailPage } = await import('./RequestDetailPage.jsx');

const RID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const REQUEST = {
  id: RID,
  created_at: '2026-10-12T00:14:00Z',
  status: 'pending',
  concern_type: 'family',
  follow_up_at: null,
  note: 'Please help.\nSecond line.',
  disclosed: {
    full_name: 'Ana Reyes',
    grade_level: 12,
    section: 'HUMSS-A',
    class_adviser: 'Mr. Ramon Cruz',
    c1: 5,
    c2: 5,
    c3: 1,
    c4: 1,
  },
  triage: {
    score: 3.8588,
    band: 'P1',
    computed_at: '2026-10-12T00:14:01Z',
    guardrails: {
      fired: ['anySingleAtMax', 'twoOrMoreHigh'],
      weights: { c1: 0.2616, c2: 0.4531, c3: 0.1182, c4: 0.1671 },
      thresholds: { P2_MIN: 2.25, P1_MIN: 3.5 },
      grayZoneHalfWidth: 0.1,
      provisional: true,
    },
  },
  office_tag: null,
  has_other_open_request: false,
  viewed_at: '2026-10-12T00:22:00Z',
  contact_attempts: 1,
  referred_to: null,
};

function renderDetail({
  rpc = { data: REQUEST, error: null },
  rpcs = {},
  tables = {},
  strict = false,
  state,
} = {}) {
  const { client, queries } = guidanceClient({
    rpc: { open_support_request: rpc, ...rpcs },
    tables,
  });
  mock.client = client;
  const page = strict ? (
    <StrictMode>
      <RequestDetailPage />
    </StrictMode>
  ) : (
    <RequestDetailPage />
  );
  renderWithAuth(<Route path="/staff/requests/:id" element={page} />, {
    path: `/staff/requests/${RID}`,
    auth: fakeAuth({ account: GUIDANCE, aal: AAL2 }),
    state,
  });
  return { client, queries };
}

describe('RequestDetailPage (Fig 23; 2.1.3.6; 2.1.3.7)', () => {
  it('opens through open_support_request exactly once, even in StrictMode', async () => {
    const { client } = renderDetail({ strict: true });
    await screen.findByText(/Ana Reyes • Grade 12 · HUMSS-A/);
    expect(client.rpc).toHaveBeenCalledTimes(1);
    expect(client.rpc).toHaveBeenCalledWith('open_support_request', { p_request_id: RID });
    // The note is never read any other way: the one table the page reads is the audit trail, for
    // its timeline (Dec 2026 Phase 5).
    for (const [table] of client.from.mock.calls) expect(table).toBe('staff_access_audit');
  });

  it('shows the note as written, the audit notice, and what is not available', async () => {
    renderDetail();
    expect(await screen.findByText(/Please help\.\s+Second line\./)).toBeInTheDocument();
    expect(
      screen.getByText(/Your access to this request was recorded at 12 Oct 2026, 8:22 AM/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Submitted 12 Oct 2026, 8:14 AM • Ref 7c9e6679/)).toBeInTheDocument();
    expect(screen.getByText('Home and family')).toBeInTheDocument();
    expect(screen.getByText(/These are not readable by any staff account/)).toBeInTheDocument();
  });

  it('shows the stored computation without recomputing it', async () => {
    renderDetail();
    const table = await screen.findByRole('table', {
      name: 'Ratings and weights used for this request',
    });
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(headers).toEqual(['Criterion', "Student's answer", 'Rating used (1–5)', 'Weight']);
    const c4 = within(table)
      .getByRole('rowheader', { name: 'C4 · Manageability / coping capacity' })
      .closest('tr');
    expect(
      within(c4)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['Very much', '1', '0.1671']);
    expect(within(table).getByText('3.8588')).toBeInTheDocument();
    expect(
      screen.getByText('Floor applied: a criterion at 5 sets at least P2.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('These weights and thresholds are provisional until the scoring session.'),
    ).toBeInTheDocument();
    expect(table.textContent).not.toMatch(/1\.308|Weighted/);
  });

  it('a request sent with no check-in explains For Review with no score', async () => {
    renderDetail({
      rpc: {
        data: {
          ...REQUEST,
          disclosed: { ...REQUEST.disclosed, c1: null, c2: null, c3: null, c4: null },
          triage: { score: null, band: 'FR', guardrails: {} },
        },
        error: null,
      },
    });
    expect(
      // Phase 13: the same words after a mood-only check-in, so they say nothing about mood.
      await screen.findByText(/No check-in answers were shared with this request/),
    ).toBeInTheDocument();
  });

  it('changes status and confirms only after the row comes back', async () => {
    const { queries } = renderDetail({
      tables: { support_requests: { data: { id: RID, status: 'reviewed' }, error: null } },
    });
    const user = userEvent.setup();
    await screen.findByText(/Ana Reyes/);
    await user.click(screen.getByRole('radio', { name: 'Reviewed' }));
    expect(await screen.findByText('Status saved.')).toBeInTheDocument();
    expect(queries.support_requests[0].calls).toEqual([
      ['update', { status: 'reviewed' }],
      ['eq', 'id', RID],
      ['select', 'id, status, referred_to'],
      ['single'],
    ]);
    expect(screen.getByRole('radio', { name: 'Reviewed' })).toHaveAttribute('aria-checked', 'true');
  });

  it('Referred first asks where to, then saves the status and the target together (Phase 14)', async () => {
    const { queries } = renderDetail({
      tables: {
        support_requests: {
          data: { id: RID, status: 'referred', referred_to: 'ipbm' },
          error: null,
        },
      },
    });
    const user = userEvent.setup();
    await screen.findByText(/Ana Reyes/);
    await user.click(screen.getByRole('radio', { name: 'Referred' }));
    expect(queries.support_requests).toBeUndefined(); // nothing saved before a target is chosen
    const save = screen.getByRole('button', { name: 'Mark as referred' });
    expect(save).toBeDisabled();
    const select = screen.getByLabelText('Referred to');
    expect(
      [...select.querySelectorAll('option:not([disabled])')].map((o) => o.textContent),
    ).toEqual([
      'Guidance office',
      'IPBM (Institute of Psychiatric and Behavioral Medicine)',
      'External professional',
      'Hotline',
    ]);
    await user.selectOptions(select, 'ipbm');
    await user.click(save);
    expect(await screen.findByText('Referral saved.')).toBeInTheDocument();
    expect(queries.support_requests[0].calls[0]).toEqual([
      'update',
      { status: 'referred', referred_to: 'ipbm' },
    ]);
    expect(
      screen.getByText('Referred to: IPBM (Institute of Psychiatric and Behavioral Medicine)'),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Referred' })).toHaveAttribute('aria-checked', 'true');
  });

  it('records a contact attempt and shows the new count (Phase 14)', async () => {
    const { client } = renderDetail({
      rpcs: { record_contact_attempt: { data: 2, error: null } },
    });
    const user = userEvent.setup();
    expect(await screen.findByText('Contact attempts: 1 of 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record a contact attempt' }));
    expect(await screen.findByText('Contact attempt recorded.')).toBeInTheDocument();
    expect(screen.getByText('Contact attempts: 2 of 3')).toBeInTheDocument();
    expect(client.rpc).toHaveBeenCalledWith('record_contact_attempt', { p_request_id: RID });
  });

  it('the third attempt says the student now sees the open door, and the button stops', async () => {
    renderDetail({
      rpc: { data: { ...REQUEST, contact_attempts: 2 }, error: null },
      rpcs: { record_contact_attempt: { data: 3, error: null } },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Record a contact attempt' }));
    expect(
      await screen.findByText(
        "All 3 attempts are recorded. The student now sees that the office's door is open to them.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record a contact attempt' })).toBeDisabled();
  });

  it('a failed attempt says so and keeps the count', async () => {
    renderDetail({
      rpcs: { record_contact_attempt: { data: null, error: { code: '23514' } } },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Record a contact attempt' }));
    expect(
      await screen.findByText('The contact attempt was not recorded. Try again.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Contact attempts: 1 of 3')).toBeInTheDocument();
  });

  it('a resolved request takes no more attempts', async () => {
    renderDetail({ rpc: { data: { ...REQUEST, status: 'resolved' }, error: null } });
    expect(await screen.findByRole('button', { name: 'Record a contact attempt' })).toBeDisabled();
    expect(
      screen.getByText('This request is resolved, so no more attempts are recorded.'),
    ).toBeInTheDocument();
  });

  it('says so when the status was not saved', async () => {
    renderDetail({ tables: { support_requests: { data: null, error: { code: 'PGRST116' } } } });
    const user = userEvent.setup();
    await screen.findByText(/Ana Reyes/);
    await user.click(screen.getByRole('radio', { name: 'Resolved' }));
    expect(await screen.findByText('The status was not saved. Try again.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Pending' })).toHaveAttribute('aria-checked', 'true');
  });

  it('sets a follow-up date as the end of that Manila day', async () => {
    const { queries } = renderDetail({
      tables: {
        support_requests: { data: { id: RID, follow_up_at: '2026-10-20T15:59:59Z' }, error: null },
      },
    });
    const user = userEvent.setup();
    await screen.findByText(/Ana Reyes/);
    await user.type(screen.getByLabelText('Follow up by'), '2026-10-20');
    await user.click(screen.getByRole('button', { name: 'Set follow-up date' }));
    expect(await screen.findByText('Follow-up date saved.')).toBeInTheDocument();
    expect(queries.support_requests[0].calls[0]).toEqual([
      'update',
      { follow_up_at: '2026-10-20T23:59:59+08:00' },
    ]);
  });

  it('links to the tag page and the directory; never offers referral notes', async () => {
    renderDetail();
    await screen.findByText(/Ana Reyes/);
    expect(screen.getByRole('link', { name: 'Assign office tag' })).toHaveAttribute(
      'href',
      `/staff/requests/${RID}/tag`,
    );
    expect(screen.getByRole('link', { name: 'Open partner directory' })).toHaveAttribute(
      'href',
      `/staff/referrals?request=${RID}`,
    );
    expect(screen.queryByText(/Add referral note/i)).not.toBeInTheDocument();
    expect(screen.getByText('No office tag yet.')).toBeInTheDocument();
  });

  it('not found and error states', async () => {
    renderDetail({ rpc: { data: null, error: { code: 'P0002' } } });
    expect(await screen.findByText('This request does not exist.')).toBeInTheDocument();
  });
});

describe('Timeline (Dec 2026 Phase 5; decision 4)', () => {
  const by = (name) => (name ? { display_name: name } : null);
  const row = (id, created_at, action, new_value, name) => ({
    id,
    created_at,
    action,
    new_value,
    staff_accounts: by(name),
  });
  const OPENED = row('a1', '2026-12-12T00:22:00Z', 'view_request', null, 'Ms. Dela Cruz');
  const AUDIT = [
    row('a0', '2026-12-11T23:00:00Z', 'state_change', null, null), // written before new_value
    OPENED,
    row('a2', '2026-12-12T00:25:00Z', 'state_change', 'reviewed', 'Ms. Dela Cruz'),
    row('a3', '2026-12-12T01:00:00Z', 'contact_attempt', null, 'Mr. Santos'),
    row('a4', '2026-12-12T01:05:00Z', 'follow_up', null, 'Mr. Santos'),
    row('a5', '2026-12-12T02:00:00Z', 'referral', 'ipbm', 'Ms. Dela Cruz'),
    row('a6', '2026-12-12T02:05:00Z', 'tag', null, 'Ms. Dela Cruz'),
  ];
  const entries = (timeline) =>
    within(timeline)
      .getAllByRole('listitem')
      .map((li) => [...li.children].map((c) => c.textContent));

  it('lists each action, the new status or referral target, the staff name, and the time', async () => {
    const { queries } = renderDetail({
      tables: { staff_access_audit: { data: AUDIT, error: null } },
    });
    const timeline = await screen.findByRole('region', { name: 'Timeline' });
    await within(timeline).findByText('Opened the request');
    expect(entries(timeline)).toEqual([
      ['Status changed', 'A staff member · 12 Dec 2026, 7:00 AM'],
      ['Opened the request', 'Ms. Dela Cruz · 12 Dec 2026, 8:22 AM'],
      ['Status set to Reviewed', 'Ms. Dela Cruz · 12 Dec 2026, 8:25 AM'],
      ['Contact attempt recorded', 'Mr. Santos · 12 Dec 2026, 9:00 AM'],
      ['Follow-up date changed', 'Mr. Santos · 12 Dec 2026, 9:05 AM'],
      [
        'Referred to IPBM (Institute of Psychiatric and Behavioral Medicine)',
        'Ms. Dela Cruz · 12 Dec 2026, 10:00 AM',
      ],
      ['Office tag assigned', 'Ms. Dela Cruz · 12 Dec 2026, 10:05 AM'],
    ]);
    expect(queries.staff_access_audit[0].calls).toEqual([
      ['select', 'id, created_at, action, new_value, staff_accounts(display_name)'],
      ['eq', 'request_id', RID],
      ['order', 'created_at', { ascending: true }],
    ]);
    // Nothing the student wrote or shared: no note, name, section, adviser, or concern.
    expect(timeline.textContent).not.toMatch(
      /Please help|Second line|Ana Reyes|HUMSS|Ramon Cruz|Home and family/,
    );
  });

  it('a status change shows at once', async () => {
    const saved = row('a9', '2026-12-12T03:00:00Z', 'state_change', 'reviewed', 'Ms. Dela Cruz');
    const { queries } = renderDetail({
      tables: {
        support_requests: { data: { id: RID, status: 'reviewed' }, error: null },
        staff_access_audit: [
          { data: [OPENED], error: null },
          { data: [OPENED, saved], error: null },
        ],
      },
    });
    const user = userEvent.setup();
    const timeline = await screen.findByRole('region', { name: 'Timeline' });
    await within(timeline).findByText('Opened the request');
    expect(within(timeline).queryByText('Status set to Reviewed')).toBeNull();
    await user.click(screen.getByRole('radio', { name: 'Reviewed' }));
    expect(await within(timeline).findByText('Status set to Reviewed')).toBeInTheDocument();
    expect(queries.staff_access_audit).toHaveLength(2);
  });

  it('says so when it cannot load, and tries again', async () => {
    renderDetail({
      tables: {
        staff_access_audit: [
          { data: null, error: { message: 'down' } },
          { data: [OPENED], error: null },
        ],
      },
    });
    const user = userEvent.setup();
    const timeline = await screen.findByRole('region', { name: 'Timeline' });
    expect(
      await within(timeline).findByText('The timeline could not be loaded.'),
    ).toBeInTheDocument();
    await user.click(within(timeline).getByRole('button', { name: 'Try again' }));
    expect(await within(timeline).findByText('Opened the request')).toBeInTheDocument();
  });

  it('with nothing recorded, says so', async () => {
    renderDetail();
    const timeline = await screen.findByRole('region', { name: 'Timeline' });
    expect(
      await within(timeline).findByText('No staff action is recorded yet.'),
    ).toBeInTheDocument();
  });
});
