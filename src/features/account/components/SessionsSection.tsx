import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../../../components/Button';
import { Spinner } from '../../../components/Spinner';
import { ApiError } from '../../../services/api-client';
import { signOut } from '../../../services/sign-out';
import type { ActiveSession } from '../../../types/models';
import {
  SESSIONS_QUERY_KEY,
  useRevokeOtherSessions,
  useRevokeSession,
  useSessions,
} from '../hooks/useSessions';
import styles from './SessionsSection.module.css';
import { paths } from '../../../routes/paths';
import { formatInstant } from '../../../i18n/format';
import { useT, type Translator } from '../../../i18n/useT';

type PendingAction = { kind: 'one'; session: ActiveSession } | { kind: 'others' };

function formatLastActive(iso: string, t: Translator): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return t('sessions.lastActive.unknown', 'unknown');
  const minutes = Math.max(0, Math.round((Date.now() - then) / 60_000));
  if (minutes < 1) return t('sessions.lastActive.justNow', 'just now');
  if (minutes < 60) {
    return t('sessions.lastActive.minutes', '{count, plural, one {# min ago} other {# min ago}}', {
      count: minutes,
    });
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return t('sessions.lastActive.hours', '{count, plural, one {# h ago} other {# h ago}}', {
      count: hours,
    });
  }
  return formatInstant(iso, { dateStyle: 'medium' });
}

/**
 * Active sessions and devices (issue #79). Lists the user's sessions with
 * coarse device/location only (never an IP), lets them sign one out or every
 * other one, and treats revoking the current session as a real sign-out.
 */
export function SessionsSection() {
  const t = useT();
  const { data: sessions, isLoading, isError, refetch, isFetching } = useSessions();
  const revokeSessionMutation = useRevokeSession();
  const revokeOthersMutation = useRevokeOtherSessions();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [pending, setPending] = useState<PendingAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const otherSessions = (sessions ?? []).filter((session) => !session.isCurrent);
  const isBusy = revokeSessionMutation.isPending || revokeOthersMutation.isPending;

  async function confirm() {
    if (!pending) return;
    setNotice(null);

    try {
      if (pending.kind === 'one') {
        await revokeSessionMutation.mutateAsync(pending.session.id);
        if (pending.session.isCurrent) {
          // Revoking this device is a sign-out: clear every piece of client
          // state through the shared helper, not just the token.
          await signOut('logout', { queryClient });
          setPending(null);
          navigate(paths.login, { replace: true });
          return;
        }
        setNotice(
          t('sessions.notice.signedOutDevice', 'Signed out {device}.', {
            device: pending.session.device,
          }),
        );
      } else {
        const result = await revokeOthersMutation.mutateAsync();
        setNotice(
          t(
            'sessions.notice.signedOutOthers',
            'Signed out {count, plural, one {# other session} other {# other sessions}}.',
            { count: result.revokedCount },
          ),
        );
      }
      setPending(null);
    } catch (error) {
      // A session revoked elsewhere is not an error — it is already gone.
      if (error instanceof ApiError && error.status === 404) {
        if (pending.kind === 'one') {
          queryClient.setQueryData<ActiveSession[]>(SESSIONS_QUERY_KEY, (list) =>
            list ? list.filter((session) => session.id !== pending.session.id) : list,
          );
        }
        setNotice(
          t('sessions.notice.alreadySignedOut', 'That session was already signed out.'),
        );
        setPending(null);
        void refetch();
        return;
      }
      setPending(null);
      setNotice(
        error instanceof Error
          ? error.message
          : t(
              'sessions.notice.signOutError',
              'Could not sign that session out. Please try again.',
            ),
      );
    }
  }

  return (
    <section className={styles.section} aria-labelledby="sessions-heading">
      <div className={styles.header}>
        <div>
          <h2 id="sessions-heading" className={styles.title}>
            {t('sessions.title', 'Active sessions')}
          </h2>
          <p className={styles.description}>
            {t(
              'sessions.description',
              'Devices currently signed in to your account. Sign out anything you no longer use — for example, a clinic kiosk you forgot to log out of.',
            )}
          </p>
        </div>
      </div>

      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}

      {isLoading ? (
        <p className={styles.loading} role="status">
          <Spinner size={14} /> {t('sessions.loading', 'Loading your sessions…')}
        </p>
      ) : isError ? (
        <div className={styles.error} role="alert">
          <p>{t('sessions.loadError', 'We couldn’t load your sessions.')}</p>
          <Button variant="secondary" size="small" onClick={() => void refetch()} loading={isFetching}>
            {t('sessions.tryAgain', 'Try again')}
          </Button>
        </div>
      ) : (
        <>
          <ul className={styles.list}>
            {(sessions ?? []).map((session) => (
              <li key={session.id} className={styles.session}>
                <div className={styles.sessionDetails}>
                  <p className={styles.device}>
                    {session.device}
                    {session.isCurrent && (
                      <span className={styles.currentBadge}>
                        {t('sessions.thisDevice', 'This device')}
                      </span>
                    )}
                  </p>
                  <p className={styles.meta}>
                    {session.approximateLocation ??
                      t('sessions.locationUnavailable', 'Location unavailable')}{' '}
                    ·{' '}
                    {t('sessions.lastActive', 'Last active {time}', {
                      time: formatLastActive(session.lastActiveAt, t),
                    })}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="small"
                  onClick={() => setPending({ kind: 'one', session })}
                >
                  {session.isCurrent
                    ? t('sessions.signOutThisDevice', 'Sign out this device')
                    : t('sessions.signOut', 'Sign out')}
                </Button>
              </li>
            ))}
          </ul>

          {otherSessions.length === 0 ? (
            <p className={styles.empty}>
              {t('sessions.noOtherDevices', 'No other devices are signed in.')}
            </p>
          ) : (
            <Button variant="danger" onClick={() => setPending({ kind: 'others' })}>
              {t('sessions.signOutEverywhere', 'Sign out everywhere else')}
            </Button>
          )}
        </>
      )}

      {pending && (
        <div className={styles.backdrop}>
          <div
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-confirm-heading"
          >
            <h3 id="session-confirm-heading" className={styles.dialogTitle}>
              {pending.kind === 'one'
                ? pending.session.isCurrent
                  ? t('sessions.confirm.thisDeviceTitle', 'Sign out this device?')
                  : t('sessions.confirm.deviceTitle', 'Sign out {device}?', {
                      device: pending.session.device,
                    })
                : t('sessions.confirm.allOthersTitle', 'Sign out all other devices?')}
            </h3>
            <p className={styles.dialogBody}>
              {pending.kind === 'one' && pending.session.isCurrent
                ? t(
                    'sessions.confirm.thisDeviceBody',
                    'You will be logged out of DocForum on this device and will need to log in again.',
                  )
                : t(
                    'sessions.confirm.otherDeviceBody',
                    'That device will need to log in again. Your current session stays signed in.',
                  )}
            </p>
            <div className={styles.dialogActions}>
              <Button
                variant="secondary"
                onClick={() => setPending(null)}
                disabled={isBusy}
                // eslint-disable-next-line jsx-a11y/no-autofocus -- destructive-action modal focuses safe Cancel button on open (https://github.com/DocForum/docforum-web/issues/458)
                autoFocus
              >
                {t('sessions.confirm.cancel', 'Cancel')}
              </Button>
              <Button variant="danger" onClick={() => void confirm()} loading={isBusy}>
                {t('sessions.confirm.signOut', 'Sign out')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
