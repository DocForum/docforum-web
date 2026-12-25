import { describe, expect, it } from 'vitest';
import { ApiError } from '../../services/api-client';
import {
  ADMIN_USERS_PAGE_SIZE,
  accountState,
  hasDroppedFilters,
  isLastAdminError,
  toAdminUserQuery,
  validateDeactivationReason,
} from './query';

describe('admin user query (#70, #424)', () => {
  it('maps the filters onto core\'s parameters', () => {
    expect(toAdminUserQuery({}, null)).toEqual({ cursor: null, limit: ADMIN_USERS_PAGE_SIZE });
    expect(
      toAdminUserQuery({ emailPrefix: ' ada ', role: 'admin', state: 'deactivated' }, 'cur-1'),
    ).toEqual({
      emailPrefix: 'ada',
      role: 'admin',
      state: 'deactivated',
      cursor: 'cur-1',
      limit: ADMIN_USERS_PAGE_SIZE,
    });
  });

  it('notices filters the link carried but the console ignored', () => {
    const search = new URLSearchParams({ 'users-f-role': 'wizard' });
    expect(hasDroppedFilters(search, {})).toBe(true);
    expect(hasDroppedFilters(new URLSearchParams({ 'users-f-role': 'admin' }), { role: 'admin' })).toBe(false);
    expect(hasDroppedFilters(new URLSearchParams(), {})).toBe(false);
  });

  it('puts deleted before deactivated', () => {
    expect(accountState({ deleted: false, deactivatedAt: null })).toBe('active');
    expect(accountState({ deleted: false, deactivatedAt: '2026-01-01' })).toBe('deactivated');
    expect(accountState({ deleted: true, deactivatedAt: '2026-01-01' })).toBe('deleted');
  });

  it('validates the deactivation reason length and collapses whitespace', () => {
    expect(validateDeactivationReason('short')).toEqual({
      error: 'Write at least 10 characters explaining why this account is being deactivated.',
    });
    expect(validateDeactivationReason('   compromised   account   ')).toEqual({ reason: 'compromised account' });
    expect(validateDeactivationReason('x'.repeat(501))).toMatchObject({ error: expect.stringMatching(/500/) });
  });

  it('recognises the last-admin conflict by code and by message', () => {
    expect(isLastAdminError(new ApiError('nope', 409, undefined, { code: 'LAST_ADMIN' }))).toBe(true);
    expect(isLastAdminError(new ApiError('cannot remove the last active admin', 409))).toBe(true);
    expect(isLastAdminError(new ApiError('conflict', 409))).toBe(false);
    expect(isLastAdminError(new ApiError('server error', 500))).toBe(false);
  });
});
