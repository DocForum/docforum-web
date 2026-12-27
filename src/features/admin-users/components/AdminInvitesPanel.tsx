import { useId, useRef, useState, type RefObject } from 'react';
import { Button } from '../../../components/Button';
import { useTableUrlState, type FilterDefinition } from '../../../components/DataTable';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import { useRowRemovalFocus } from '../../../hooks/useRowRemovalFocus';
import { useTimeZone } from '../../../i18n/TimeZoneProvider';
import { formatInstant } from '../../../i18n/format';
import { formatDateTime } from '../../../i18n/time-zone';
import { useFormat } from '../../../i18n/useFormat';
import { useT, type Translate } from '../../../i18n/useT';
import { ApiError } from '../../../services/api-client';
import type { AdminInvite, AdminInviteStatus } from '../../../types/models';
import { useAdminInvites, useRevokeAdminInvite, useSendAdminInvite } from '../hooks/useAdminUsers';
import styles from './AdminUsers.module.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INVITE_STATUSES: AdminInviteStatus[] = ['pending', 'redeemed', 'expired', 'revoked'];

function inviteStatusLabel(status: AdminInviteStatus, t: Translate): string {
  switch (status) {
    case 'pending':
      return t('adminInvites.status.pending', 'Pending');
    case 'redeemed':
      return t('adminInvites.status.redeemed', 'Accepted');
    case 'expired':
      return t('adminInvites.status.expired', 'Expired');
    default:
      return t('adminInvites.status.revoked', 'Revoked');
  }
}

// The labels here are never shown; the screen uses `inviteStatusLabel`.
const INVITE_FILTERS: FilterDefinition[] = [
  {
    key: 'status',
    label: 'Status',
    type: 'select',
    options: INVITE_STATUSES.map((value) => ({ value, label: value })),
  },
];

function emptyCopy(status: AdminInviteStatus, t: Translate): string {
  switch (status) {
    case 'pending':
      return t('adminInvites.empty', 'No admin invitations are pending.');
    case 'redeemed':
      return t('adminInvites.emptyRedeemed', 'No admin invitations have been accepted.');
    case 'expired':
      return t('adminInvites.emptyExpired', 'No admin invitations have expired.');
    default:
      return t('adminInvites.emptyRevoked', 'No admin invitations have been revoked.');
  }
}

/** The one date that explains the current status, and its column heading. */
function statusDateFor(
  status: AdminInviteStatus,
  t: Translate,
): { heading: string; value: (invite: AdminInvite) => string | null } {
  switch (status) {
    case 'pending':
      return { heading: t('adminInvites.col.expires', 'Expires'), value: (invite) => invite.expiresAt };
    case 'redeemed':
      return { heading: inviteStatusLabel(status, t), value: (invite) => invite.consumedAt };
    case 'expired':
      return { heading: inviteStatusLabel(status, t), value: (invite) => invite.expiresAt };
    default:
      return { heading: inviteStatusLabel(status, t), value: (invite) => invite.revokedAt };
  }
}

/** Relative first, because that is the question; the exact time stays visible
 * underneath rather than in a tooltip touch and keyboard users can't reach. */
function RelativeTime({ value }: { value: string | null }) {
  const { formatRelativeTime } = useFormat();
  const { timeZone } = useTimeZone();
  if (!value) return <>—</>;
  return (
    <time dateTime={value}>
      {formatRelativeTime(value)}
      <span className={styles.absoluteTime}>{formatDateTime(value, timeZone)}</span>
    </time>
  );
}

interface InviteTableProps {
  status: AdminInviteStatus;
  invites: AdminInvite[];
  headingRef: RefObject<HTMLHeadingElement | null>;
  onNote: (note: string) => void;
}

/** Rendered with `key={status}`: switching status replaces every row, which
 * the focus hook must not mistake for a removal or a rollback. */
function InviteTable({ status, invites, headingRef, onNote }: InviteTableProps) {
  const t = useT();
  const revoke = useRevokeAdminInvite();
  const rowsRef = useRef<HTMLTableSectionElement>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const { rememberRemovedRow, forgetRemovedRow } = useRowRemovalFocus(
    invites.map((invite) => invite.id),
    { containerRef: rowsRef, fallbackRef: headingRef },
  );
  const statusDate = statusDateFor(status, t);
  const canRevoke = status === 'pending';

  // Other rows' buttons stay enabled while a revoke is in flight: one of them
  // is where focus goes when this row disappears.
  async function handleRevoke(invite: AdminInvite) {
    if (revoke.isPending) return;
    setFailed(false);
    onNote('');
    rememberRemovedRow(invite.id);
    try {
      const result = await revoke.mutateAsync(invite.id);
      onNote(
        result.alreadyRevoked
          ? t('adminInvites.note.alreadyRevoked', 'The invitation to {email} had already been revoked.', {
              email: invite.email,
            })
          : t('adminInvites.note.revoked', 'The invitation to {email} was revoked.', { email: invite.email }),
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        // The refetch drops the row, so focus still moves to its neighbour.
        onNote(
          t(
            'adminInvites.note.alreadyAccepted',
            "{email} has already accepted their invitation, so it can't be revoked.",
            { email: invite.email },
          ),
        );
      } else {
        forgetRemovedRow();
        setFailed(true);
      }
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <>
      {invites.length === 0 ? (
        <p className={styles.muted}>{emptyCopy(status, t)}</p>
      ) : (
        <table className={styles.table}>
          <caption className={styles.srOnly}>
            {t('adminInvites.tableCaption', 'Admin invitations with the selected status')}
          </caption>
          <thead>
            <tr>
              <th scope="col">{t('adminInvites.col.email', 'Email')}</th>
              <th scope="col">{t('adminInvites.col.invited', 'Invited')}</th>
              <th scope="col">{statusDate.heading}</th>
              {canRevoke && <th scope="col">{t('adminInvites.col.action', 'Action')}</th>}
            </tr>
          </thead>
          <tbody ref={rowsRef}>
            {invites.map((invite) => {
              const confirming = confirmingId === invite.id;
              return (
                <tr key={invite.id} data-row-id={invite.id}>
                  <th scope="row">{invite.email}</th>
                  <td>{formatInstant(invite.createdAt, { dateStyle: 'medium' })}</td>
                  <td>
                    <RelativeTime value={statusDate.value(invite)} />
                  </td>
                  {canRevoke && (
                    <td>
                      <span className={styles.inlineConfirm}>
                        {/* One button for both steps, so focus survives the change. */}
                        <Button
                          variant={confirming ? 'danger' : 'secondary'}
                          size="small"
                          loading={confirming && revoke.isPending}
                          aria-label={
                            confirming
                              ? t('adminInvites.confirmRevokeFor', 'Confirm revoke invitation to {email}', { email: invite.email })
                              : t('adminInvites.revokeFor', 'Revoke invitation to {email}', { email: invite.email })
                          }
                          onClick={() =>
                            confirming ? void handleRevoke(invite) : setConfirmingId(invite.id)
                          }
                        >
                          {confirming
                            ? t('adminInvites.confirmRevoke', 'Confirm revoke')
                            : t('adminInvites.revoke', 'Revoke')}
                        </Button>
                        {confirming && (
                          <Button
                            variant="secondary"
                            size="small"
                            disabled={revoke.isPending}
                            aria-label={t('adminInvites.keepFor', 'Keep invitation to {email}', { email: invite.email })}
                            onClick={() => setConfirmingId(null)}
                          >
                            {t('adminInvites.keep', 'Keep')}
                          </Button>
                        )}
                      </span>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {failed && (
        <p className={styles.error} role="alert">
          {t(
            'adminInvites.error.revoke',
            "We couldn't revoke that invitation, so it still works. Please try again.",
          )}
        </p>
      )}
    </>
  );
}

/** Admin invites (issues #70, #425): send, list by status and revoke. */
export function AdminInvitesPanel() {
  const t = useT();
  const fieldId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { filterValues, setFilter } = useTableUrlState({ id: 'invites', filters: INVITE_FILTERS });
  const status = (filterValues.status as AdminInviteStatus | undefined) ?? 'pending';
  const invites = useAdminInvites(status);
  const rows = invites.data?.pages.flatMap((page) => page.items);
  const send = useSendAdminInvite();
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [note, setNote] = useState('');

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (send.isPending) return;
    const value = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(value)) {
      setFormError(t('adminInvites.error.invalidEmail', 'Enter a valid email address, for example name@example.org.'));
      return;
    }
    setFormError(null);
    send.mutate(
      { email: value },
      {
        onSuccess: () => setEmail(''),
        onError: (error) => {
          setFormError(
            error instanceof ApiError && error.status === 409
              ? t('adminInvites.error.alreadyPending', 'An invite is already pending for that address.')
              : t('adminInvites.error.send', "We couldn't send that invite. Nothing was sent — please try again."),
          );
        },
      },
    );
  }

  return (
    <section className="card" aria-labelledby="admin-invites-heading">
      <h2 id="admin-invites-heading">{t('adminInvites.title', 'Invite an admin')}</h2>
      <p className={styles.muted}>
        {t(
          'adminInvites.subtitle',
          'Invited people set their own password from the email link. Only admins can invite other admins.',
        )}
      </p>

      <form className={styles.inviteForm} onSubmit={handleSubmit} noValidate>
        <label htmlFor={fieldId} className={styles.label}>
          {t('adminInvites.emailLabel', 'Email address')}
        </label>
        <div className={styles.inviteRow}>
          <input
            id={fieldId}
            type="email"
            className={styles.input}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setFormError(null);
            }}
            aria-invalid={Boolean(formError)}
            aria-describedby={formError ? `${fieldId}-error` : undefined}
            placeholder={t('adminInvites.emailPlaceholder', 'name@example.org')}
            autoComplete="email"
          />
          <Button type="submit" loading={send.isPending}>
            {t('adminInvites.send', 'Send invite')}
          </Button>
        </div>
        {formError && (
          <p id={`${fieldId}-error`} className={styles.error} role="alert">
            {formError}
          </p>
        )}
      </form>

      <div className={styles.listHeader}>
        <h3 ref={headingRef} tabIndex={-1} className={styles.listTitle}>
          {t('adminInvites.listTitle', 'Invitations')}
        </h3>
        <div className={styles.listFilter}>
          <label htmlFor={`${fieldId}-status`} className={styles.label}>
            {t('adminInvites.statusLabel', 'Invitation status')}
          </label>
          <select
            id={`${fieldId}-status`}
            className={styles.input}
            value={status}
            onChange={(event) => {
              setNote('');
              setFilter('status', event.target.value);
            }}
          >
            {INVITE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {inviteStatusLabel(value, t)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Always mounted, so screen readers announce the text when it arrives. */}
      <p role="status" className={note ? styles.notice : styles.srOnly}>
        {note}
      </p>

      {invites.isPending && <Skeleton lines={2} label={t('adminInvites.loading', 'Loading invitations')} />}
      {invites.isError && (
        <InlineError
          title={t('adminInvites.error.loadTitle', "Couldn't load invitations")}
          message={t(
            'adminInvites.error.loadMessage',
            "The list of invitations didn't load. Sending a new invite still works.",
          )}
          onRetry={() =>
            void (invites.isFetchNextPageError ? invites.fetchNextPage() : invites.refetch())
          }
        />
      )}
      {rows && (
        <InviteTable
          key={status}
          status={status}
          invites={rows}
          headingRef={headingRef}
          onNote={setNote}
        />
      )}
      {invites.hasNextPage && !invites.isFetchNextPageError && (
        <div className={styles.loadMore}>
          <Button
            variant="secondary"
            size="small"
            loading={invites.isFetchingNextPage}
            onClick={() => void invites.fetchNextPage()}
          >
            {t('adminInvites.loadMore', 'Load more')}
          </Button>
        </div>
      )}
    </section>
  );
}
