// Admin user management (issues #70, #424, #425). The directory, the invite
// list and invite revocation follow docforum-core's `modules/users`: both lists
// are strict about query parameters (anything unknown is a `400`) and page as
// `{items, nextCursor}`. `GET /admin/users/:id` is still missing in core. See
// ARCHITECTURE_ESSENTIALS.md "Known assumptions — Phase W6".
import { apiFetch } from './api-client';
import type {
  AdminInvitePage,
  AdminInviteQuery,
  AdminUser,
  AdminUserPage,
  AdminUserQuery,
  CreatedAdminInvite,
  DeactivateAdminUserInput,
  RevokeAdminInviteResult,
  SendAdminInviteInput,
} from '../types/models';

export function listAdminUsers(
  query: AdminUserQuery,
  accessToken: string,
  signal?: AbortSignal,
): Promise<AdminUserPage> {
  const params = new URLSearchParams();
  // Core stores addresses in lower case and compares the prefix exactly.
  const emailPrefix = query.emailPrefix?.trim().toLowerCase();
  if (emailPrefix) params.set('emailPrefix', emailPrefix);
  if (query.role) params.set('role', query.role);
  if (query.state) params.set('state', query.state);
  params.set('limit', String(query.limit));
  if (query.cursor) params.set('cursor', query.cursor);

  return apiFetch<AdminUserPage>(`/admin/users?${params.toString()}`, { accessToken, signal });
}

export function getAdminUser(
  userId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/admin/users/${userId}`, { accessToken, signal });
}

/** 409 + `LAST_ADMIN` when this is the last active admin (assumed code — the
 * error envelope only carries `{message}` on the live API today). */
export function deactivateAdminUser(
  userId: string,
  input: DeactivateAdminUserInput,
  accessToken: string,
): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/admin/users/${userId}/deactivate`, {
    method: 'POST',
    body: input,
    accessToken,
  });
}

export function reactivateAdminUser(userId: string, accessToken: string): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/admin/users/${userId}/reactivate`, {
    method: 'POST',
    accessToken,
  });
}

export function listAdminInvites(
  query: AdminInviteQuery,
  accessToken: string,
  signal?: AbortSignal,
): Promise<AdminInvitePage> {
  const params = new URLSearchParams({ status: query.status, limit: String(query.limit) });
  if (query.cursor) params.set('cursor', query.cursor);
  return apiFetch<AdminInvitePage>(`/admin/invites?${params.toString()}`, { accessToken, signal });
}

export function sendAdminInvite(
  input: SendAdminInviteInput,
  accessToken: string,
): Promise<CreatedAdminInvite> {
  return apiFetch<CreatedAdminInvite>('/admin/invites', { method: 'POST', body: input, accessToken });
}

/** Idempotent: a second revoke is `200` with `alreadyRevoked: true`. An invite
 * that was already accepted is a `409`. */
export function revokeAdminInvite(
  inviteId: string,
  accessToken: string,
): Promise<RevokeAdminInviteResult> {
  return apiFetch<RevokeAdminInviteResult>(`/admin/invites/${inviteId}`, {
    method: 'DELETE',
    accessToken,
  });
}
