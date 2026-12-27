// Filter helpers for admin user management (issues #70, #424) — pure so the
// mapping to core's query and the last-admin rule are testable without a DOM.
import { englishTranslator } from '../../i18n/englishTranslator';
import type { Translate } from '../../i18n/useT';
import type { FilterDefinition } from '../../components/DataTable';
import { ApiError } from '../../services/api-client';
import type { AdminUser, AdminUserQuery, AdminUserState, Role } from '../../types/models';

export const ADMIN_USERS_PAGE_SIZE = 10;

/** Namespaces the directory's URL parameters (`users-f-role`, `users-cursor`). */
export const ADMIN_USERS_TABLE_ID = 'users';

export const ADMIN_USER_FILTERS: FilterDefinition[] = [
  { key: 'emailPrefix', label: 'Email starts with', type: 'text' },
  {
    key: 'role',
    label: 'Role',
    type: 'select',
    options: [
      { value: 'patient', label: 'Patients' },
      { value: 'doctor', label: 'Doctors' },
      { value: 'facility', label: 'Facility staff' },
      { value: 'admin', label: 'Admins' },
    ],
  },
  {
    key: 'state',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'active', label: 'Active' },
      { value: 'deactivated', label: 'Deactivated' },
      { value: 'deleted', label: 'Deleted' },
    ],
  },
];

/** `filterValues` comes from `useTableUrlState`, which has already dropped any
 * select value outside the lists above. */
export function toAdminUserQuery(
  filterValues: Record<string, string>,
  cursor: string | null,
): AdminUserQuery {
  return {
    emailPrefix: filterValues.emailPrefix?.trim() || undefined,
    role: filterValues.role as Role | undefined,
    state: filterValues.state as AdminUserState | undefined,
    cursor,
    limit: ADMIN_USERS_PAGE_SIZE,
  };
}

/** True when the link carried a filter that was ignored, so the screen can say
 * so instead of quietly showing a wider list. */
export function hasDroppedFilters(
  search: URLSearchParams,
  filterValues: Record<string, string>,
): boolean {
  return ADMIN_USER_FILTERS.some(({ key }) => {
    const raw = search.get(`${ADMIN_USERS_TABLE_ID}-f-${key}`) ?? search.get(key);
    return Boolean(raw) && filterValues[key] === undefined;
  });
}

/** Deleted wins over deactivated, matching core's `state` buckets. */
export function accountState(user: Pick<AdminUser, 'deleted' | 'deactivatedAt'>): AdminUserState {
  if (user.deleted) return 'deleted';
  return user.deactivatedAt ? 'deactivated' : 'active';
}

export function adminRoleLabel(role: Role, t: Translate = englishTranslator): string {
  switch (role) {
    case 'patient':
      return t('adminUsers.roleValue.patient', 'Patient');
    case 'doctor':
      return t('adminUsers.roleValue.doctor', 'Doctor');
    case 'facility':
      return t('adminUsers.roleValue.facility', 'Facility staff');
    case 'admin':
      return t('adminUsers.roleValue.admin', 'Admin');
    default:
      return role;
  }
}

export function accountStateLabel(state: AdminUserState, t: Translate = englishTranslator): string {
  switch (state) {
    case 'active':
      return t('adminUsers.status.active', 'Active');
    case 'deactivated':
      return t('adminUsers.status.deactivated', 'Deactivated');
    default:
      return t('adminUsers.status.deleted', 'Deleted');
  }
}

/** 10–500 characters, whitespace collapsed; returns the reason or an error. */
export function validateDeactivationReason(
  raw: string,
  t: Translate = englishTranslator,
): { reason: string } | { error: string } {
  const reason = raw.replace(/\s+/g, ' ').trim();
  if (reason.length < 10) {
    return {
      error: t(
        'adminUsers.validation.tooShort',
        'Write at least 10 characters explaining why this account is being deactivated.',
      ),
    };
  }
  if (reason.length > 500) {
    return { error: t('adminUsers.validation.tooLong', 'Keep the reason to 500 characters or fewer.') };
  }
  return { reason };
}

/**
 * The last-active-admin guard. docforum-core#39 names the rule but not a code,
 * so accept a `LAST_ADMIN` code and fall back to the 409 + message it is
 * expected to send today.
 */
export function isLastAdminError(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status !== 409) return false;
  if (error.code === 'LAST_ADMIN') return true;
  return /last\s+active\s+admin|last\s+admin/i.test(error.message);
}
