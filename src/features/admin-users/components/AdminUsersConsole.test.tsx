import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import * as adminUsersService from '../../../services/admin-users-service';
import { ApiError } from '../../../services/api-client';
import type { AdminUser } from '../../../types/models';
import { render, screen, waitFor, within } from '../../../test/render';
import { AdminUsersConsole } from './AdminUsersConsole';

vi.mock('../../../services/admin-users-service');

const ADMIN = {
  id: 'usr-admin-1',
  email: 'ada.admin@example.test',
  role: 'admin',
  locale: 'en',
  emailVerifiedAt: '2026-01-08T10:00:00.000Z',
  deactivatedAt: null,
  deletedAt: null,
  deleted: false,
  createdAt: '2026-01-08T09:00:00.000Z',
  updatedAt: '2026-01-08T09:00:00.000Z',
} satisfies AdminUser;

const DELETED: AdminUser = {
  ...ADMIN,
  id: 'usr-gone',
  email: null,
  role: 'patient',
  deleted: true,
  deletedAt: '2026-10-01T09:00:00.000Z',
};

const listAdminUsers = vi.mocked(adminUsersService.listAdminUsers);
const lastQuery = () => listAdminUsers.mock.lastCall![0];

beforeEach(() => {
  vi.clearAllMocks();
  listAdminUsers.mockResolvedValue({ items: [ADMIN], nextCursor: null });
  vi.mocked(adminUsersService.listAdminInvites).mockResolvedValue({ items: [], nextCursor: null });
});

describe('AdminUsersConsole (#70, #424)', () => {
  it('lists accounts by email with their status', async () => {
    render(<AdminUsersConsole />, { route: '/admin/users', role: 'admin' });

    const row = (await screen.findByRole('rowheader', { name: ADMIN.email })).closest('tr')!;
    expect(within(row).getByText('Active')).toBeInTheDocument();
    // One page only: no paging controls.
    expect(screen.queryByRole('navigation', { name: /users pages/i })).not.toBeInTheDocument();
  });

  it('shows a deleted account without an email or any action', async () => {
    listAdminUsers.mockResolvedValue({ items: [DELETED], nextCursor: null });
    render(<AdminUsersConsole />, { route: '/admin/users', role: 'admin' });

    const row = (await screen.findByRole('rowheader', { name: 'Deleted account' })).closest('tr')!;
    expect(within(row).getByText('Deleted')).toBeInTheDocument();
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
  });

  it('reads the filters and cursor from the URL, so a reload keeps them', async () => {
    render(<AdminUsersConsole />, {
      route: '/admin/users?users-f-emailPrefix=ada&users-f-role=admin&users-f-state=active&users-cursor=cur-9',
      role: 'admin',
    });

    await screen.findByRole('rowheader', { name: ADMIN.email });
    expect(lastQuery()).toEqual({
      emailPrefix: 'ada',
      role: 'admin',
      state: 'active',
      cursor: 'cur-9',
      limit: 10,
    });
    expect(screen.getByLabelText(/email starts with/i)).toHaveValue('ada');
  });

  it('says so when a filter in the link is not recognised', async () => {
    render(<AdminUsersConsole />, { route: '/admin/users?users-f-state=zombie', role: 'admin' });
    expect(await screen.findByText(/weren't recognised/i)).toBeInTheDocument();
    expect(lastQuery().state).toBeUndefined();
  });

  it('pages forward and back by cursor, and a filter change starts over', async () => {
    const user = userEvent.setup();
    const page = (id: string, nextCursor: string | null) => ({
      items: [{ ...ADMIN, id, email: `${id}@example.test` }],
      nextCursor,
    });
    listAdminUsers.mockImplementation(async ({ cursor }) => {
      if (cursor === 'cur-2') return page('second', 'cur-3');
      if (cursor === 'cur-3') return page('third', null);
      return page('first', 'cur-2');
    });
    render(<AdminUsersConsole />, { route: '/admin/users', role: 'admin' });

    await screen.findByText('first@example.test');
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('second@example.test');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('third@example.test');
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Previous' }));
    await screen.findByText('second@example.test');

    await user.selectOptions(screen.getByLabelText('Role'), 'doctor');
    await screen.findByText('first@example.test');
    expect(lastQuery()).toMatchObject({ role: 'doctor', cursor: null });
  });

  it('starts over instead of retrying a cursor the server rejects', async () => {
    const user = userEvent.setup();
    listAdminUsers.mockImplementation(async ({ cursor }) => {
      if (cursor) throw new ApiError('Invalid cursor.', 400, undefined, { code: 'INVALID_CURSOR' });
      return { items: [ADMIN], nextCursor: null };
    });
    render(<AdminUsersConsole />, { route: '/admin/users?users-cursor=stale', role: 'admin' });

    await screen.findByText(/couldn't load users/i);
    await user.click(screen.getByRole('button', { name: /try again|retry/i }));
    expect(await screen.findByRole('rowheader', { name: ADMIN.email })).toBeInTheDocument();
  });

  it('links each user to the audit trail filtered by that user', async () => {
    const user = userEvent.setup();
    render(<AdminUsersConsole />, { route: '/admin/users', role: 'admin' });

    await user.click(await screen.findByRole('button', { name: /manage/i }));

    const link = screen.getByRole('link', { name: /view activity in the audit trail/i });
    expect(link).toHaveAttribute('href', `/admin/audit?actor=${ADMIN.id}`);
  });

  it('surfaces the last-admin guard clearly instead of a generic failure', async () => {
    const user = userEvent.setup();
    vi.mocked(adminUsersService.deactivateAdminUser).mockRejectedValue(
      new ApiError('cannot deactivate the last active admin', 409, undefined, { code: 'LAST_ADMIN' }),
    );

    render(<AdminUsersConsole />, { route: '/admin/users', role: 'admin' });

    await user.click(await screen.findByRole('button', { name: /manage/i }));
    const reason = screen.getByLabelText(/why are you deactivating/i);
    await user.type(reason, 'Account compromised in a phishing incident.');

    await user.click(screen.getByRole('button', { name: /^Deactivate account$/ }));
    await user.click(screen.getByRole('button', { name: /confirm deactivation/i }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/last active admin/i));
    expect(screen.getByRole('alert')).toHaveTextContent(/invite or reactivate another admin first/i);
    expect(adminUsersService.deactivateAdminUser).toHaveBeenCalledWith(
      ADMIN.id,
      { reason: 'Account compromised in a phishing incident.' },
      expect.any(String),
    );
  });
});
