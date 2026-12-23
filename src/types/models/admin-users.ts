import type { Role } from './core';

// --- Admin user management (Phase W6, issues #70, #424, #425) ----------------
// `GET /admin/users`, `GET /admin/invites` and `DELETE /admin/invites/:id`
// mirror docforum-core's `modules/users` (core #275, #277). The `reason` body on
// deactivate is still ASSUMED against docforum-core#39. See
// ARCHITECTURE_ESSENTIALS.md "Known assumptions — Phase W6".
// The list is deliberately PII-minimal: core returns no name.

export type AdminUserState = 'active' | 'deactivated' | 'deleted';

export interface AdminUser {
  id: string;
  /** `null` for a deleted account: core never returns the placeholder address. */
  email: string | null;
  role: Role;
  locale: string;
  emailVerifiedAt: string | null;
  deactivatedAt: string | null;
  deletedAt: string | null;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Keyset page: `nextCursor` is opaque and `null` on the last page. */
export interface AdminUserPage {
  items: AdminUser[];
  nextCursor: string | null;
}

/** Core rejects any other parameter with a `400`. */
export interface AdminUserQuery {
  /** Matches the start of the address, never the middle. */
  emailPrefix?: string;
  role?: Role;
  state?: AdminUserState;
  cursor?: string | null;
  limit: number;
}

export interface DeactivateAdminUserInput {
  /** Required, 10–500 characters — it is written to the audit trail. */
  reason: string;
}

/** Derived by core from the invite's timestamps. */
export type AdminInviteStatus = 'pending' | 'redeemed' | 'expired' | 'revoked';

export interface AdminInvite {
  id: string;
  email: string;
  status: AdminInviteStatus;
  expiresAt: string;
  consumedAt: string | null;
  revokedAt: string | null;
  invitedByUserId: string;
  createdAt: string;
}

export interface AdminInvitePage {
  items: AdminInvite[];
  nextCursor: string | null;
}

export interface AdminInviteQuery {
  status: AdminInviteStatus;
  cursor?: string | null;
  limit: number;
}

export interface RevokeAdminInviteResult {
  invite: AdminInvite;
  /** True when someone had already revoked it: still a success. */
  alreadyRevoked: boolean;
}

export interface SendAdminInviteInput {
  email: string;
}

/** Core's `201` also carries a one-time `token` and `inviteUrl`. They are left
 * out here on purpose: this console doesn't display them. */
export interface CreatedAdminInvite {
  id: string;
  email: string;
  expiresAt: string;
}
