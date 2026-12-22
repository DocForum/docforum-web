import { useId, useState } from 'react';
import { Button } from '../../../components/Button';
import { Dialog } from '../../../components/Dialog';
import { ApiError } from '../../../services/api-client';
import type { AdminUser } from '../../../types/models';
import { useDeactivateAdminUser, useReactivateAdminUser } from '../hooks/useAdminUsers';
import { adminRoleLabel, adminUserStatusLabel, isLastAdminError, validateDeactivationReason } from '../query';
import styles from './AdminUsers.module.css';
import { formatInstant } from '../../../i18n/format';
import { useT } from '../../../i18n/useT';

interface AdminUserDialogProps {
  user: AdminUser;
  onClose: () => void;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : formatInstant(date, { dateStyle: 'medium', timeStyle: 'short' });
}

/**
 * User detail (issue #70): role, status, live session count, and the
 * deactivate/reactivate action. Deactivation is destructive, so it needs a
 * written reason (10–500 characters, kept for the audit trail) and states what
 * happens to the user's sessions. The last-active-admin conflict is surfaced
 * as its own explanation, not as a generic failure.
 */
export function AdminUserDialog({ user, onClose }: AdminUserDialogProps) {
  const t = useT();
  const headingId = useId();
  const reasonId = useId();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const deactivate = useDeactivateAdminUser(user.id);
  const reactivate = useReactivateAdminUser(user.id);

  const failure = deactivate.error ?? reactivate.error;

  function handleDeactivate() {
    if (deactivate.isPending) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    const result = validateDeactivationReason(reason, t);
    if ('error' in result) {
      setReasonError(result.error);
      return;
    }
    setReasonError(null);
    deactivate.mutate({ reason: result.reason }, { onSuccess: onClose });
  }

  return (
    <Dialog open onClose={onClose} labelledBy={headingId}>
      <div className={styles.panel}>
        <h2 id={headingId} className={styles.panelTitle}>
          {user.fullName}
        </h2>

        <dl className={styles.detailList}>
          <dt>{t('adminUserDialog.email', 'Email')}</dt>
          <dd>{user.email}</dd>
          <dt>{t('adminUserDialog.role', 'Role')}</dt>
          <dd className={styles.capitalise}>{adminRoleLabel(user.role, t)}</dd>
          <dt>{t('adminUserDialog.status', 'Status')}</dt>
          <dd>
            <span className={user.status === 'active' ? styles.statusActive : styles.statusOff}>
              {adminUserStatusLabel(user.status, t)}
            </span>
          </dd>
          <dt>{t('adminUserDialog.signedInSessions', 'Signed-in sessions')}</dt>
          <dd>{user.activeSessionCount}</dd>
          <dt>{t('adminUserDialog.created', 'Created')}</dt>
          <dd>{formatDate(user.createdAt)}</dd>
          <dt>{t('adminUserDialog.lastActive', 'Last active')}</dt>
          <dd>{formatDate(user.lastActiveAt)}</dd>
          {user.status === 'deactivated' && (
            <>
              <dt>{t('adminUserDialog.deactivated', 'Deactivated')}</dt>
              <dd>{formatDate(user.deactivatedAt)}</dd>
              <dt>{t('adminUserDialog.reasonOnRecord', 'Reason on record')}</dt>
              <dd>{user.deactivationReason ?? '—'}</dd>
            </>
          )}
        </dl>

        {user.status === 'active' ? (
          <div className={styles.actionBlock}>
            <p className={styles.notice}>
              {t(
                'adminUserDialog.deactivationNotice',
                'Deactivating this account ends its {count, plural, one {# active session} other {# active sessions}} immediately. The person will not be able to sign in, but their records are kept.',
                { count: user.activeSessionCount },
              )}
            </p>
            <label htmlFor={reasonId} className={styles.label}>
              {t('adminUserDialog.reasonLabel', 'Why are you deactivating this account?')}
            </label>
            <textarea
              id={reasonId}
              className={styles.textarea}
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setReasonError(null);
              }}
              placeholder={t(
                'adminUserDialog.reasonPlaceholder',
                'For example: account compromised, or staff member has left.',
              )}
              aria-describedby={reasonError ? `${reasonId}-error` : undefined}
            />
            <p className={styles.hint}>
              {t('adminUserDialog.reasonHint', '10–500 characters. Admins can see this in the audit trail.')}
            </p>
            {reasonError && (
              <p id={`${reasonId}-error`} className={styles.error} role="alert">
                {reasonError}
              </p>
            )}
            <div className={styles.panelActions}>
              <Button variant="secondary" onClick={onClose} disabled={deactivate.isPending}>
                {t('adminUserDialog.keepActive', 'Keep account active')}
              </Button>
              <Button
                variant="danger"
                onClick={handleDeactivate}
                loading={deactivate.isPending}
                disabled={!reason.trim()}
              >
                {confirming
                  ? t('adminUserDialog.confirmDeactivation', 'Confirm deactivation')
                  : t('adminUserDialog.deactivate', 'Deactivate account')}
              </Button>
            </div>
            {confirming && (
              <p className={styles.confirmNote} role="status">
                {t(
                  'adminUserDialog.confirmNote',
                  "Press {action} to end the account's sessions. This cannot be undone from this screen without reactivating it.",
                  { action: t('adminUserDialog.confirmDeactivation', 'Confirm deactivation') },
                )}
              </p>
            )}
          </div>
        ) : (
          <div className={styles.actionBlock}>
            <p className={styles.notice}>
              {t(
                'adminUserDialog.reactivationNotice',
                'Reactivating restores the account. The person will need to sign in again; their previous sessions stay ended.',
              )}
            </p>
            <div className={styles.panelActions}>
              <Button variant="secondary" onClick={onClose} disabled={reactivate.isPending}>
                {t('adminUserDialog.close', 'Close')}
              </Button>
              <Button
                onClick={() => reactivate.mutate(undefined, { onSuccess: onClose })}
                loading={reactivate.isPending}
              >
                {t('adminUserDialog.reactivate', 'Reactivate account')}
              </Button>
            </div>
          </div>
        )}

        {failure && (
          <p className={styles.error} role="alert">
            {isLastAdminError(failure)
              ? t(
                  'adminUserDialog.error.lastAdmin',
                  "This is the last active admin, so this account can't be deactivated. Invite or reactivate another admin first, then try again.",
                )
              : failure instanceof ApiError && failure.status === 409
                ? t(
                    'adminUserDialog.error.conflict',
                    'This account changed since it was loaded. Close this dialog and reopen it to see the latest details.',
                  )
                : t('adminUserDialog.error.generic', "That didn't go through, so nothing has changed. Please try again.")}
          </p>
        )}
      </div>
    </Dialog>
  );
}
