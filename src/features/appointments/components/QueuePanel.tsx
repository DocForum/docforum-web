import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/states/EmptyState';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import { FormError } from '../../../components/FormError';
import { ApiError } from '../../../services/api-client';
import { useAppointmentQueue, useCheckIn, useQueueNotification } from '../hooks/useAppointmentQueue';
import {
  canCheckIn,
  checkInOpensAt,
  deriveQueuePhase,
  isCheckInWindowClosed,
} from '../queue';
import { formatSlotTime, shouldPollQueue } from '../slot';
import type { AppointmentQueue, PatientAppointment, QueuePhase } from '../../../types/models';
import styles from './QueuePanel.module.css';
import { useLocaleStore } from '../../../store/locale-store';
import { useTimeZone } from '../../../i18n/TimeZoneProvider';

interface Props {
  appointment: PatientAppointment;
  now: Date;
}

/** A queue read that came back too long ago is not "live" — say so instead of
 * leaving a stale position looking current. */
const STALE_AFTER_MS = 60_000;

function unavailableMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 404) {
    return 'Check-in is not available for this visit yet.';
  }
  if (error instanceof ApiError) return error.message;
  return 'The live queue could not be loaded.';
}

function phaseHeading(phase: QueuePhase): string {
  switch (phase) {
    case 'not_open':
      return 'Check-in is not open yet';
    case 'can_check_in':
      return 'Check-in is open';
    case 'waiting':
      return 'You are in the queue';
    case 'being_seen':
      return "It's your turn";
  }
}

/** null is reported as "not published", never as 0 — a missing position must
 * not read as "you're next". `position` counts earlier same-day appointments
 * still not completed, so it is always worded as approximate. */
function queueDetail(queue: AppointmentQueue, phase: QueuePhase): string {
  if (phase === 'being_seen') return 'Go to the desk now — the clinician is ready for you.';
  if (queue.position === null) return 'Your place in the queue has not been published yet.';

  const ahead = `about ${queue.position} ahead of you`;
  const wait =
    queue.estimatedWaitMinutes === null
      ? ' · no wait estimate yet'
      : ` · about ${queue.estimatedWaitMinutes} min (estimate)`;
  return `${ahead}${wait}`;
}

function notOpenDetail(slotStartIso: string, now: Date, locale: string, timeZone: string): string {
  if (isCheckInWindowClosed(slotStartIso, now)) {
    return 'The check-in window for this appointment has closed.';
  }
  const opens = checkInOpensAt(slotStartIso);
  if (!opens) return 'Check-in opens on the day of your appointment.';
  return `Check-in opens at ${formatSlotTime(opens.toISOString(), locale, timeZone)}.`;
}

function checkInErrorMessage(error: unknown, queue: AppointmentQueue | undefined): string | null {
  if (!error) return null;
  if (error instanceof ApiError && error.status === 409) {
    if (queue?.checkedInAt || /already checked in/i.test(error.message)) {
      return "You're already checked in.";
    }
    return "Check-in isn't open yet.";
  }
  if (error instanceof ApiError) return error.message;
  return 'We could not check you in. Try again.';
}

export function QueuePanel({ appointment, now }: Props) {
  const locale = useLocaleStore((state) => state.formattingLocale);
  const { timeZone } = useTimeZone();
  const queueQuery = useAppointmentQueue(appointment.id, shouldPollQueue(appointment, now));
  const checkInMutation = useCheckIn(appointment.id);
  const [alertsWanted, setAlertsWanted] = useState(false);
  const notification = useQueueNotification(queueQuery.data, alertsWanted);

  if (queueQuery.isError) {
    return (
      <InlineError
        title="The live queue isn't available"
        message={unavailableMessage(queueQuery.error)}
        onRetry={() => void queueQuery.refetch()}
      />
    );
  }

  const queue = queueQuery.data;
  if (!queue) {
    return queueQuery.isFetching ? (
      <Skeleton lines={2} label="Checking the live queue" />
    ) : (
      <EmptyState
        title="No live queue is available for this visit yet"
        description="Your place in the queue appears here once the clinic opens check-in on the day."
        action={{ label: 'Back to your appointments', to: '/patient/appointments' }}
      />
    );
  }

  const slotStartIso = appointment.availabilitySlot.startTime;
  const phase = deriveQueuePhase(queue, slotStartIso, now);
  const stale = queueQuery.dataUpdatedAt > 0 && now.getTime() - queueQuery.dataUpdatedAt > STALE_AFTER_MS;
  const actionError = checkInErrorMessage(checkInMutation.error, queue);

  async function toggleAlerts(event: ChangeEvent<HTMLInputElement>) {
    const wanted = event.target.checked;
    setAlertsWanted(wanted);
    // Asked for here, on a deliberate click — never on page load, and never
    // again once the browser has answered.
    if (wanted && notification.permission === 'default') await notification.requestPermission();
  }

  const windowClosed = phase === 'not_open' && isCheckInWindowClosed(slotStartIso, now);

  return (
    <section className={styles.panel} aria-labelledby="queue-heading">
      <h2 className={styles.heading} id="queue-heading">
        {windowClosed ? 'Check-in window closed' : phaseHeading(phase)}
      </h2>

      {phase === 'waiting' && queue.checkedInAt ? (
        <p className={styles.checkedIn}>Checked in at {formatSlotTime(queue.checkedInAt, locale, timeZone)}.</p>
      ) : null}

      <p className={styles.state} role="status" aria-live="polite">
        {phase === 'not_open'
          ? notOpenDetail(slotStartIso, now, locale, timeZone)
          : phase === 'can_check_in'
            ? 'You can check in now for your appointment.'
            : queueDetail(queue, phase)}
      </p>

      {stale && (
        <p className={styles.stale} role="status">
          This position is more than a minute old — the queue may have moved on.
        </p>
      )}

      <FormError message={actionError} />

      {canCheckIn(queue, slotStartIso, now) && (
        <Button onClick={() => checkInMutation.mutate()} loading={checkInMutation.isPending}>
          {checkInMutation.isPending ? 'Checking you in…' : 'Check in'}
        </Button>
      )}

      {/* A denied permission is stated once and then left alone; the queue
          still updates on the page, which is the part that matters. */}
      {phase === 'waiting' && notification.permission !== 'unsupported' ? (
        notification.canRequest ? (
          <label className={styles.alerts}>
            <input type="checkbox" checked={alertsWanted} onChange={toggleAlerts} />
            Alert me when I am close to the front
          </label>
        ) : notification.permission === 'denied' ? (
          <p className={styles.notice}>
            Browser alerts are turned off for this site, so we will not ask again. Your queue position still updates here.
          </p>
        ) : (
          <p className={styles.notice}>You will get a browser alert when you are close to the front.</p>
        )
      ) : null}
    </section>
  );
}
