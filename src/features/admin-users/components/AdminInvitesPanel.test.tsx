import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import * as adminUsersService from '../../../services/admin-users-service';
import { ApiError } from '../../../services/api-client';
import type { AdminInvite, AdminInviteStatus } from '../../../types/models';
import { render, screen, waitFor } from '../../../test/render';
import { AdminInvitesPanel } from './AdminInvitesPanel';

vi.mock('../../../services/admin-users-service');

const DAY = 86_400_000;
const fromNow = (ms: number) => new Date(Date.now() + ms).toISOString();

function invite(name: string, overrides: Partial<AdminInvite> = {}): AdminInvite {
  return {
    id: `inv-${name}`,
    email: `${name}@example.test`,
    status: 'pending',
    expiresAt: fromNow(3 * DAY + 60_000),
    consumedAt: null,
    revokedAt: null,
    invitedByUserId: 'usr-admin',
    createdAt: fromNow(-DAY),
    ...overrides,
  };
}

/** The server's rows; the mocks below read and change them. */
let rows: AdminInvite[];
const list = vi.mocked(adminUsersService.listAdminInvites);
const revoke = vi.mocked(adminUsersService.revokeAdminInvite);
const setStatus = (id: string, status: AdminInviteStatus) => {
  rows = rows.map((row) => (row.id === id ? { ...row, status } : row));
};

beforeEach(() => {
  vi.clearAllMocks();
  rows = [invite('ann'), invite('bob'), invite('cat')];
  list.mockImplementation(async ({ status }) => ({
    items: rows.filter((row) => row.status === status),
    nextCursor: null,
  }));
  revoke.mockImplementation(async (id) => {
    setStatus(id, 'revoked');
    return { invite: rows.find((row) => row.id === id)!, alreadyRevoked: false };
  });
});

const renderPanel = (route = '/admin/users') =>
  render(<AdminInvitesPanel />, { route, role: 'admin' });

async function confirmRevoke(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(
    await screen.findByRole('button', { name: `Revoke invitation to ${name}@example.test` }),
  );
  const confirm = screen.getByRole('button', {
    name: `Confirm revoke invitation to ${name}@example.test`,
  });
  expect(confirm).toHaveFocus();
  await user.click(confirm);
}

describe('AdminInvitesPanel (#425)', () => {
  it('asks for pending invites and shows a relative expiry with the exact time', async () => {
    renderPanel();

    const row = (await screen.findByRole('rowheader', { name: 'ann@example.test' })).closest('tr')!;
    expect(list.mock.lastCall![0]).toEqual({ status: 'pending', cursor: null, limit: 10 });
    const expiry = row.querySelector('time')!;
    expect(expiry).toHaveTextContent(/in 3 days/);
    expect(expiry).toHaveAttribute('datetime', rows[0].expiresAt);
    expect(expiry).toHaveTextContent(/\d{4}/);
  });

  it('filters by status and offers Revoke only for pending invites', async () => {
    const user = userEvent.setup();
    rows.push(invite('old', { status: 'redeemed', consumedAt: fromNow(-2 * DAY) }));
    renderPanel();
    await screen.findByText('ann@example.test');

    await user.selectOptions(screen.getByLabelText('Invitation status'), 'redeemed');

    expect(await screen.findByText('old@example.test')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Accepted' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /revoke/i })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Invitation status'), 'expired');
    expect(await screen.findByText('No admin invitations have expired.')).toBeInTheDocument();
  });

  it('keeps the status from the URL', async () => {
    rows = [invite('gone', { status: 'revoked', revokedAt: fromNow(-DAY) })];
    renderPanel('/admin/users?invites-f-status=revoked');
    expect(await screen.findByText('gone@example.test')).toBeInTheDocument();
    expect(screen.getByLabelText('Invitation status')).toHaveValue('revoked');
  });

  it('loads further pages by cursor', async () => {
    const user = userEvent.setup();
    list.mockImplementation(async ({ cursor }) =>
      cursor === 'cur-2'
        ? { items: [invite('zoe')], nextCursor: null }
        : { items: [invite('ann')], nextCursor: 'cur-2' },
    );
    renderPanel();

    await user.click(await screen.findByRole('button', { name: 'Load more' }));

    expect(await screen.findByText('zoe@example.test')).toBeInTheDocument();
    expect(screen.getByText('ann@example.test')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('revokes an invite, says so, and moves focus to the neighbouring row', async () => {
    const user = userEvent.setup();
    renderPanel();
    await confirmRevoke(user, 'bob');

    expect(
      await screen.findByText('The invitation to bob@example.test was revoked.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'bob@example.test' })).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Revoke invitation to cat@example.test' }),
    ).toHaveFocus();
  });

  it('moves focus to the heading when the last invite goes', async () => {
    const user = userEvent.setup();
    rows = [invite('ann')];
    renderPanel();
    await confirmRevoke(user, 'ann');

    await screen.findByText('No admin invitations are pending.');
    expect(screen.getByRole('heading', { name: 'Invitations' })).toHaveFocus();
  });

  it('treats an invite someone else already revoked as success, with a note', async () => {
    const user = userEvent.setup();
    revoke.mockImplementation(async (id) => {
      setStatus(id, 'revoked');
      return { invite: rows[0], alreadyRevoked: true };
    });
    renderPanel();
    await confirmRevoke(user, 'ann');

    expect(await screen.findByText(/ann@example.test had already been revoked/i)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('explains a 409 as already accepted and refetches the list', async () => {
    const user = userEvent.setup();
    revoke.mockImplementation(async (id) => {
      setStatus(id, 'redeemed');
      throw new ApiError('redeemed', 409, undefined, { code: 'ADMIN_INVITE_REDEEMED' });
    });
    renderPanel();
    await confirmRevoke(user, 'ann');

    expect(await screen.findByText(/ann@example.test has already accepted/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('rowheader', { name: 'ann@example.test' })).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the row and reports any other failure', async () => {
    const user = userEvent.setup();
    revoke.mockRejectedValue(new ApiError('boom', 500));
    renderPanel();
    await confirmRevoke(user, 'ann');

    expect(await screen.findByRole('alert')).toHaveTextContent(/it still works/i);
    expect(screen.getByRole('rowheader', { name: 'ann@example.test' })).toBeInTheDocument();
  });
});
