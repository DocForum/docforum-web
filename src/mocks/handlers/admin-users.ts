// Admin user management (issues #70, #424, #425): the account directory,
// deactivate / reactivate, and admin invites. The two lists mirror
// docforum-core's strict query schemas: an unknown parameter is a 400. The last-active-admin guard is enforced here
// so the UI's error state is exercised by the mock too.
import { http, HttpResponse } from 'msw';
import { db } from '../db';
import { badRequest, conflict, notFound, paramId, respond } from '../helpers';
import { useMockStore } from '../mock-store';
import type {
  AdminInvite,
  AdminInviteStatus,
  AdminUser,
  AdminUserState,
  CreatedAdminInvite,
  RevokeAdminInviteResult,
  Role,
} from '../../types/models';

const ROLES: Role[] = ['patient', 'doctor', 'facility', 'admin'];
const USER_STATES: AdminUserState[] = ['active', 'deactivated', 'deleted'];
const INVITE_STATUSES: AdminInviteStatus[] = ['pending', 'redeemed', 'expired', 'revoked'];

function countActiveAdmins(): number {
  return db.adminUsers.filter(
    (user) => user.role === 'admin' && !user.deactivatedAt && !user.deleted,
  ).length;
}

function userState(user: AdminUser): AdminUserState {
  if (user.deleted) return 'deleted';
  return user.deactivatedAt ? 'deactivated' : 'active';
}

/** Status is derived from the timestamps on every read, like core. */
function withStatus(invite: AdminInvite): AdminInvite {
  let status: AdminInviteStatus = 'pending';
  if (invite.revokedAt) status = 'revoked';
  else if (invite.consumedAt) status = 'redeemed';
  else if (Date.parse(invite.expiresAt) <= Date.now()) status = 'expired';
  return { ...invite, status };
}

const invalidQuery = (message: string) => badRequest(message, 'VALIDATION_FAILED');

/** Core's `.strict()` query schemas: reject what the endpoint doesn't take. */
function unknownParams(params: URLSearchParams, allowed: string[]) {
  const unknown = [...params.keys()].filter((key) => !allowed.includes(key));
  return unknown.length > 0 ? invalidQuery(`Unrecognized key(s): ${unknown.join(', ')}`) : null;
}

type Keyed = { id: string; createdAt: string };

/** Newest first; the cursor names the last row of the page, as in core. */
function keysetPage<T extends Keyed>(rows: T[], params: URLSearchParams) {
  const limit = Number(params.get('limit') ?? '50');
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
    return invalidQuery('limit must be between 1 and 200.');
  }
  const compare = (a: Keyed, b: Keyed) =>
    b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
  let sorted = [...rows].sort(compare);

  const cursor = params.get('cursor');
  if (cursor !== null) {
    let raw = '';
    try {
      raw = atob(cursor);
    } catch {
      // Handled by the separator check below.
    }
    const [createdAt, id] = raw.split('|');
    if (!createdAt || !id) return badRequest('Invalid cursor.', 'INVALID_CURSOR');
    sorted = sorted.filter((row) => compare(row, { createdAt, id }) > 0);
  }

  const items = sorted.slice(0, limit);
  const last = items[items.length - 1];
  return {
    items,
    nextCursor: last && sorted.length > limit ? btoa(`${last.createdAt}|${last.id}`) : null,
  };
}

/** The dev panel's "empty" scenario only knows bare arrays. */
const isEmptyScenario = () => useMockStore.getState().scenario === 'empty';

export const adminUserHandlers = [
  http.get(
    '*/admin/users',
    respond('json', ({ request }) => {
      const params = new URL(request.url).searchParams;
      const rejected = unknownParams(params, ['role', 'state', 'emailPrefix', 'cursor', 'limit']);
      if (rejected) return rejected;

      const role = params.get('role');
      const state = params.get('state');
      const emailPrefix = params.get('emailPrefix');
      if (role !== null && !ROLES.includes(role as Role)) return invalidQuery('Unknown role.');
      if (state !== null && !USER_STATES.includes(state as AdminUserState)) {
        return invalidQuery('Unknown state.');
      }
      if (emailPrefix === '') return invalidQuery('emailPrefix must not be empty.');

      const rows = isEmptyScenario()
        ? []
        : db.adminUsers.filter(
            (user) =>
              (role === null || user.role === role) &&
              (state === null || userState(user) === state) &&
              (emailPrefix === null || Boolean(user.email?.startsWith(emailPrefix))),
          );
      return keysetPage(rows, params);
    }),
  ),

  http.get(
    '*/admin/users/:userId',
    respond('json', ({ params }) => {
      const user = db.adminUsers.find((row) => row.id === paramId(params, 'userId'));
      return user ?? notFound('user');
    }),
  ),

  http.post(
    '*/admin/users/:userId/deactivate',
    respond('json', async ({ params, request }) => {
      const userId = paramId(params, 'userId');
      const user = db.adminUsers.find((row) => row.id === userId);
      if (!user) return notFound('user');
      const body = (await request.json().catch(() => ({}))) as { reason?: string };
      const reason = (body.reason ?? '').trim();
      if (reason.length < 10 || reason.length > 500) {
        return badRequest('a reason of 10–500 characters is required');
      }
      if (user.deactivatedAt) return user;
      if (user.role === 'admin' && countActiveAdmins() <= 1) {
        return HttpResponse.json(
          {
            message: 'Mock API: this is the last active admin and cannot be deactivated',
            code: 'LAST_ADMIN',
          },
          { status: 409 },
        );
      }

      const updated: AdminUser = {
        ...user,
        deactivatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.adminUsers = db.adminUsers.map((row) => (row.id === userId ? updated : row));
      return updated;
    }),
  ),

  http.post(
    '*/admin/users/:userId/reactivate',
    respond('json', ({ params }) => {
      const userId = paramId(params, 'userId');
      const user = db.adminUsers.find((row) => row.id === userId);
      if (!user) return notFound('user');
      const updated: AdminUser = {
        ...user,
        deactivatedAt: null,
        updatedAt: new Date().toISOString(),
      };
      db.adminUsers = db.adminUsers.map((row) => (row.id === userId ? updated : row));
      return updated;
    }),
  ),

  http.get(
    '*/admin/invites',
    respond('json', ({ request }) => {
      const params = new URL(request.url).searchParams;
      const rejected = unknownParams(params, ['status', 'cursor', 'limit']);
      if (rejected) return rejected;
      const status = (params.get('status') ?? 'pending') as AdminInviteStatus;
      if (!INVITE_STATUSES.includes(status)) return invalidQuery('Unknown status.');

      const rows = isEmptyScenario()
        ? []
        : db.adminInvites.map(withStatus).filter((invite) => invite.status === status);
      return keysetPage(rows, params);
    }),
  ),

  http.post(
    '*/admin/invites',
    respond('json', async ({ request }) => {
      const body = (await request.json().catch(() => ({}))) as { email?: string };
      const email = (body.email ?? '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return badRequest('a valid email address is required');
      }
      if (db.adminInvites.some((row) => row.email === email && withStatus(row).status === 'pending')) {
        return conflict('an invite is already pending for that address');
      }
      const invite: AdminInvite = {
        id: `inv-admin-${Date.now()}`,
        email,
        status: 'pending',
        expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        consumedAt: null,
        revokedAt: null,
        invitedByUserId: 'usr-admin-demo',
        createdAt: new Date().toISOString(),
      };
      db.adminInvites = [...db.adminInvites, invite];
      const created: CreatedAdminInvite = { id: invite.id, email, expiresAt: invite.expiresAt };
      return HttpResponse.json(created, { status: 201 });
    }),
  ),

  http.delete(
    '*/admin/invites/:inviteId',
    respond('json', ({ params }) => {
      const inviteId = paramId(params, 'inviteId');
      const invite = db.adminInvites.find((row) => row.id === inviteId);
      if (!invite) return notFound('invite');
      if (invite.consumedAt) {
        return HttpResponse.json(
          {
            message: 'This invite has already been redeemed and cannot be revoked.',
            code: 'ADMIN_INVITE_REDEEMED',
          },
          { status: 409 },
        );
      }
      const alreadyRevoked = invite.revokedAt !== null;
      const revoked = alreadyRevoked ? invite : { ...invite, revokedAt: new Date().toISOString() };
      db.adminInvites = db.adminInvites.map((row) => (row.id === inviteId ? revoked : row));
      const result: RevokeAdminInviteResult = { invite: withStatus(revoked), alreadyRevoked };
      return result;
    }),
  ),
];
