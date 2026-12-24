import { useState } from 'react';
import { Button } from '../../../components/Button';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import { useErrorMessage } from '../../../hooks/useErrorText';
import { useOptionalT } from '../../../i18n/useOptionalT';
import { useT } from '../../../i18n/useT';
import { FALLBACK_TIME_ZONE, formatTime, isValidTimeZone } from '../../../i18n/time-zone';
import type { DoctorAppointment } from '../../../types/models';
import { addDays, formatLongDate, todayIn } from '../../../utils/date-input';
import { useMyDoctorProfile } from '../../consultation/hooks/useConsultationOrders';
import { useDoctorAppointments } from '../hooks/useDoctorToday';
import { statusLabel } from '../status';
import styles from './UpcomingAppointments.module.css';

const DAYS_SHOWN = 7;

function isCancelled(appointment: DoctorAppointment): boolean {
  return (
    appointment.slot === null ||
    appointment.status === 'cancelled' ||
    appointment.status === 'late_cancelled'
  );
}

/**
 * The doctor's schedule, a week at a time from today (issue #418). Days and
 * times are always the doctor's profile zone, which is how core reads the
 * range too — never the browser's. Shows who and when only: no intake or
 * visit reason is fetched for a visit that isn't today's.
 */
export function UpcomingAppointments() {
  const t = useT();
  const errorMessage = useErrorMessage();
  const profile = useMyDoctorProfile();

  return (
    <section className={styles.panel} aria-labelledby="upcoming-appointments-heading">
      <h2 id="upcoming-appointments-heading" className={styles.title}>
        {t('doctorUpcoming.title', 'Upcoming appointments')}
      </h2>
      {profile.data ? (
        <UpcomingWeek
          timeZone={isValidTimeZone(profile.data.timeZone) ? profile.data.timeZone : FALLBACK_TIME_ZONE}
        />
      ) : profile.isError ? (
        <InlineError
          title={t('doctorUpcoming.loadFailed', 'Your upcoming appointments couldn’t be loaded')}
          message={errorMessage(profile.error) ?? ''}
          onRetry={() => void profile.refetch()}
          retryLabel={t('common.tryAgain', 'Try again')}
        />
      ) : (
        <Skeleton lines={4} label={t('doctorUpcoming.loading', 'Loading upcoming appointments')} />
      )}
    </section>
  );
}

function UpcomingWeek({ timeZone }: { timeZone: string }) {
  const t = useT();
  const { locale } = useOptionalT();
  const errorMessage = useErrorMessage();
  const [weekOffset, setWeekOffset] = useState(0);
  const [showCancelled, setShowCancelled] = useState(false);

  const from = addDays(todayIn(timeZone), weekOffset * DAYS_SHOWN);
  const to = addDays(from, DAYS_SHOWN - 1);
  const appointments = useDoctorAppointments(from, to);

  const rows = appointments.data ?? [];
  const visible = rows.filter((row) => showCancelled || !isCancelled(row));
  const withoutTime = visible.filter((row) => row.slot === null);
  const days = Array.from({ length: DAYS_SHOWN }, (_, index) => addDays(from, index)).map((day) => ({
    day,
    rows: visible
      .filter((row) => row.slot && todayIn(timeZone, new Date(row.slot.startTime)) === day)
      .sort((a, b) => Date.parse(a.slot!.startTime) - Date.parse(b.slot!.startTime)),
  }));

  return (
    <>
      <div className={styles.controls}>
        <p className={styles.range} aria-live="polite">
          {t('doctorUpcoming.range', '{from} to {to}', {
            from: formatLongDate(from, locale),
            to: formatLongDate(to, locale),
          })}
        </p>
        <div className={styles.buttons}>
          <Button variant="secondary" size="small" onClick={() => setWeekOffset((week) => week - 1)}>
            {t('doctorUpcoming.previousWeek', 'Previous week')}
          </Button>
          <Button variant="secondary" size="small" onClick={() => setWeekOffset((week) => week + 1)}>
            {t('doctorUpcoming.nextWeek', 'Next week')}
          </Button>
        </div>
      </div>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={showCancelled}
          onChange={(event) => setShowCancelled(event.target.checked)}
        />
        {t('doctorUpcoming.showCancelled', 'Show cancelled appointments')}
      </label>

      {appointments.isPending ? (
        <Skeleton lines={4} label={t('doctorUpcoming.loading', 'Loading upcoming appointments')} />
      ) : appointments.isError ? (
        <InlineError
          title={t('doctorUpcoming.loadFailed', 'Your upcoming appointments couldn’t be loaded')}
          message={errorMessage(appointments.error) ?? ''}
          onRetry={() => void appointments.refetch()}
          retryLabel={t('common.tryAgain', 'Try again')}
        />
      ) : (
        <>
          {days.map(({ day, rows: dayRows }) => (
            <div key={day} className={styles.day}>
              <h3 className={styles.dayHeading}>{formatLongDate(day, locale)}</h3>
              {dayRows.length > 0 ? (
                <ul className={styles.list}>
                  {dayRows.map((row) => (
                    <li key={row.id} className={styles.row}>
                      <time className={styles.time} dateTime={row.slot!.startTime}>
                        {formatTime(row.slot!.startTime, timeZone, undefined, locale)}
                      </time>
                      <span className={styles.patient}>{row.patient.fullName}</span>
                      <span className={styles.status} data-status={row.status}>
                        {statusLabel(row.status, t)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.muted}>{t('doctorUpcoming.emptyDay', 'No appointments')}</p>
              )}
            </div>
          ))}
          {withoutTime.length > 0 ? (
            <div className={styles.day}>
              <h3 className={styles.dayHeading}>
                {t('doctorUpcoming.cancelledHeading', 'Cancelled this week, time released')}
              </h3>
              <ul className={styles.list}>
                {withoutTime.map((row) => (
                  <li key={row.id} className={styles.row}>
                    <span className={styles.patient}>{row.patient.fullName}</span>
                    <span className={styles.status} data-status={row.status}>
                      {statusLabel(row.status, t)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}

      <p className={styles.muted}>
        {t('doctorUpcoming.zone', 'Days and times are in your schedule’s time zone ({timeZone}).', {
          timeZone,
        })}
      </p>
    </>
  );
}
