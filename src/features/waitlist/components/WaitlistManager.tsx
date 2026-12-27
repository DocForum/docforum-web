import { useState } from 'react';
import { useIntl } from 'react-intl';
import { Link } from 'react-router-dom';
import { Button } from '../../../components/Button';
import { Dialog } from '../../../components/Dialog';
import { FormError } from '../../../components/FormError';
import { EmptyState } from '../../../components/states/EmptyState';
import { InlineError } from '../../../components/states/InlineError';
import { queryErrorMessage } from '../../../components/states/QueryState';
import { Skeleton } from '../../../components/states/Skeleton';
import { useErrorMessage } from '../../../hooks/useErrorText';
import { useT } from '../../../i18n/useT';
import { ApiError } from '../../../services/api-client';
import type { PreferredTimeWindow, WaitlistEntry, WaitlistStatus } from '../../../types/models';
import {
  useLeaveWaitlist,
  useUpdateWaitlistEntry,
  useWaitlist,
} from '../hooks/useWaitlist';
import { WINDOW_ORDER, windowLabel, type Translate } from '../window-label';
import styles from './Waitlist.module.css';
import { paths } from '../../../routes/paths';

function statusLabel(status: WaitlistStatus, t: Translate): string {
  switch (status) {
    case 'offer_pending':
      return t('waitlist.status.offerPending', 'Offer waiting for you');
    case 'booked':
      return t('waitlist.status.booked', 'Booked');
    case 'expired':
      return t('waitlist.status.expired', 'Expired');
    case 'left':
      return t('waitlist.status.left', 'Left');
    case 'waiting':
    default:
      return t('waitlist.status.waiting', 'Waiting');
  }
}

function useEntryName() {
  const t = useT();
  return (entry: WaitlistEntry) =>
    entry.doctorName ??
    entry.specialtyName ??
    t('waitlist.nextAvailableDoctor', 'Next available doctor');
}

function WaitlistRow({ entry }: { entry: WaitlistEntry }) {
  const t = useT();
  const intl = useIntl();
  const entryName = useEntryName();
  const [timeWindow, setTimeWindow] = useState<PreferredTimeWindow>(entry.preferredWindow);
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const updateMutation = useUpdateWaitlistEntry();
  const leaveMutation = useLeaveWaitlist();
  const errorMessage = useErrorMessage();

  const name = entryName(entry);
  const target = entry.specialtyName
    ? entry.doctorName
      ? entry.specialtyName
      : t('waitlist.anyDoctorIn', 'Any doctor in {specialty}', {
          specialty: entry.specialtyName,
        })
    : t('waitlist.anySpecialty', 'Any specialty');

  const isActive = entry.status === 'waiting' || entry.status === 'offer_pending';
  const changed = timeWindow !== entry.preferredWindow;
  const conflict =
    updateMutation.error instanceof ApiError && updateMutation.error.status === 409;

  function save() {
    updateMutation.mutate({
      entryId: entry.id,
      input: { preferredWindow: timeWindow, expectedUpdatedAt: entry.updatedAt },
    });
  }

  return (
    <li className={styles.entry}>
      <div className={styles.entryHeader}>
        <div>
          <h3 className={styles.entryName}>{name}</h3>
          <p className={styles.entryDetail}>{target}</p>
        </div>
        <span className={styles.status}>{statusLabel(entry.status, t)}</span>
      </div>

      {isActive ? (
        <>
          <div className={styles.windowRow}>
            <label className={styles.fieldLabel} htmlFor={`window-${entry.id}`}>
              {t('waitlist.preferredTime', 'Preferred time')}
            </label>
            <select
              id={`window-${entry.id}`}
              className={styles.select}
              value={timeWindow}
              onChange={(event) => setTimeWindow(event.target.value as PreferredTimeWindow)}
            >
              {WINDOW_ORDER.map((value) => (
                <option key={value} value={value}>
                  {windowLabel(value, t, intl.locale)}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              onClick={save}
              disabled={!changed}
              loading={updateMutation.isPending}
            >
              {t('waitlist.save', 'Save')}
            </Button>
          </div>

          <FormError
            message={
              conflict
                ? t(
                    'waitlist.errors.changedElsewhere',
                    'This entry changed somewhere else. Reload to see the current window.',
                  )
                : errorMessage(updateMutation.error)
            }
          />

          <div className={styles.entryActions}>
            <Button variant="secondary" onClick={() => setConfirmingLeave(true)}>
              {t('waitlist.leave', 'Leave waitlist')}
            </Button>
          </div>

          <Dialog
            open={confirmingLeave}
            onClose={() => {
              setConfirmingLeave(false);
              leaveMutation.reset();
            }}
            labelledBy={`leave-heading-${entry.id}`}
            describedBy={`leave-body-${entry.id}`}
            overlayClassName={styles.overlay}
            panelClassName={styles.dialog}
          >
            <h2 id={`leave-heading-${entry.id}`} className={styles.dialogHeading}>
              {t('waitlist.leaveTitle', 'Leave this waitlist?')}
            </h2>
            <p id={`leave-body-${entry.id}`} className={styles.dialogBody}>
              {t(
                'waitlist.leaveBody',
                'You’ll stop receiving offers for {name}. Any offer already held for you is released.',
                { name },
              )}
            </p>
            <FormError message={errorMessage(leaveMutation.error)} />
            <div className={styles.dialogActions}>
              <Button
                variant="danger"
                loading={leaveMutation.isPending}
                onClick={() =>
                  leaveMutation.mutate(entry.id, { onSuccess: () => setConfirmingLeave(false) })
                }
              >
                {t('waitlist.leave', 'Leave waitlist')}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setConfirmingLeave(false)}
                disabled={leaveMutation.isPending}
              >
                {t('waitlist.keepWaiting', 'Keep waiting')}
              </Button>
            </div>
          </Dialog>
        </>
      ) : (
        <p className={styles.entryDetail}>
          {entry.status === 'booked' ? (
            <Link to={paths.patient.root}>
              {t('waitlist.seeAppointment', 'See this appointment on your care summary')}
            </Link>
          ) : (
            t('waitlist.inactive', 'This entry is no longer active.')
          )}
        </p>
      )}
    </li>
  );
}

/** "My waitlists" — manage entries: change the preferred window, leave, and
 * see what each entry is waiting for (issue #16). */
export function WaitlistManager() {
  const t = useT();
  const query = useWaitlist();

  if (query.isPending) {
    return (
      <Skeleton lines={4} label={t('waitlist.loading', 'Loading your waitlists')} />
    );
  }

  if (query.isError) {
    return (
      <InlineError
        title={t('waitlist.loadErrorTitle', 'Your waitlists couldn’t be loaded')}
        message={queryErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const entries = query.data?.items ?? [];

  if (entries.length === 0) {
    return (
      <EmptyState
        title={t('waitlist.emptyTitle', 'You’re not on a waitlist')}
        description={t(
          'waitlist.emptyDescription',
          'When the doctor or specialty you need has no openings, join the waitlist and we’ll offer you a held slot when one frees up.',
        )}
        action={{
          label: t('waitlist.findDoctor', 'Find a doctor'),
          to: paths.patient.search,
        }}
      />
    );
  }

  return (
    <ul className={styles.entries}>
      {entries.map((entry) => (
        <WaitlistRow key={`${entry.id}:${entry.updatedAt}`} entry={entry} />
      ))}
    </ul>
  );
}
