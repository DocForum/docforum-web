import { useState, type FormEvent } from 'react';
import { useAdminMetrics } from '../hooks/useAdminMetrics';
import { defaultMetricsDates, metricsWindowFromDates } from '../date-range';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import styles from './AdminMetricsDashboard.module.css';
import type { AdminMetricCell, AdminSuccessMetrics } from '../../../types/models';
import { useT, type Translator } from '../../../i18n/useT';

type MetricKey = keyof AdminSuccessMetrics['metrics'];

const METRIC_KEYS: MetricKey[] = [
  'noShowRate',
  'bookingLeadTimeDays',
  'timeFromSymptomToOrder',
  'referralCompletionRate',
  'ordersFulfilledWithinNDays',
];

function metricDefinitions(
  t: Translator,
): Record<MetricKey, { title: string; definition: string; unit: 'percent' | 'days' }> {
  return {
    noShowRate: {
      title: t('adminMetrics.noShowRate.title', 'Patient no-show rate'),
      definition: t(
        'adminMetrics.noShowRate.definition',
        'Appointments marked no-show divided by completed or no-show appointments scheduled in this range.',
      ),
      unit: 'percent',
    },
    bookingLeadTimeDays: {
      title: t('adminMetrics.bookingLeadTimeDays.title', 'Booking lead time'),
      definition: t(
        'adminMetrics.bookingLeadTimeDays.definition',
        'Mean days between booking creation and the scheduled appointment, for completed or no-show visits.',
      ),
      unit: 'days',
    },
    timeFromSymptomToOrder: {
      title: t('adminMetrics.timeFromSymptomToOrder.title', 'Symptom to order'),
      definition: t(
        'adminMetrics.timeFromSymptomToOrder.definition',
        'Time from a patient opening the app with a symptom to receiving a prescription or lab order.',
      ),
      unit: 'days',
    },
    referralCompletionRate: {
      title: t('adminMetrics.referralCompletionRate.title', 'Referral completion'),
      definition: t(
        'adminMetrics.referralCompletionRate.definition',
        'Share of referrals that reach completed status. The approved cohort and window are not instrumented yet.',
      ),
      unit: 'percent',
    },
    ordersFulfilledWithinNDays: {
      title: t('adminMetrics.ordersFulfilledWithinNDays.title', 'Orders fulfilled within N days'),
      definition: t(
        'adminMetrics.ordersFulfilledWithinNDays.definition',
        'Share of issued orders fulfilled within the agreed N-day window.',
      ),
      unit: 'percent',
    },
  };
}

function metricValue(cell: AdminMetricCell, unit: 'percent' | 'days', t: Translator): string {
  if (cell.status !== 'available') return '—';
  return unit === 'percent'
    ? new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 }).format(cell.value)
    : t('adminMetrics.daysValue', '{value} days', {
        value: new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(cell.value),
      });
}

function MetricCard({
  metricKey,
  cell,
  minimumCellCount,
  from,
  to,
}: {
  metricKey: MetricKey;
  cell: AdminMetricCell;
  minimumCellCount: number;
  from: string;
  to: string;
}) {
  const t = useT();
  const definition = metricDefinitions(t)[metricKey];
  const value = metricValue(cell, definition.unit, t);
  const isRatio = definition.unit === 'percent';

  return (
    <article className={styles.card}>
      <h2>{definition.title}</h2>
      <p className={styles.definition}>{definition.definition}</p>
      {cell.status === 'not_yet_available' ? (
        <p className={styles.unavailable} role="status">
          {t('adminMetrics.notYetAvailable', 'Not yet available')}
        </p>
      ) : cell.status === 'suppressed' ? (
        <p className={styles.suppressed} role="status">
          {t(
            'adminMetrics.suppressed',
            'Suppressed — fewer than {count} eligible appointments. The underlying count is hidden to protect privacy.',
            { count: minimumCellCount },
          )}
        </p>
      ) : (
        <>
          <figure className={styles.chart}>
            <figcaption>
              {t('adminMetrics.duringRange', '{value} during the selected date range', { value })}
            </figcaption>
            <div
              className={styles.barTrack}
              role="img"
              aria-label={t('adminMetrics.chartAria', '{title}: {value}.', { title: definition.title, value })}
            >
              <span
                className={styles.bar}
                style={{ width: `${isRatio ? Math.max(0, Math.min(1, cell.value)) * 100 : 100}%` }}
              />
            </div>
            {isRatio && (
              <div className={styles.axis} aria-hidden="true">
                <span>0%</span>
                <span>100%</span>
              </div>
            )}
          </figure>
          <table className={styles.table}>
            <caption className="sr-only">
              {t('adminMetrics.tableCaption', '{title} data for the selected range', {
                title: definition.title,
              })}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('adminMetrics.col.metric', 'Metric')}</th>
                <th scope="col">{t('adminMetrics.col.value', 'Value')}</th>
                <th scope="col">{t('adminMetrics.col.eligibleRecords', 'Eligible records')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{definition.title}</th>
                <td><bdi dir="ltr">{value}</bdi></td>
                <td><bdi dir="ltr">{cell.denominator}</bdi></td>
              </tr>
              <tr>
                <th scope="row">{t('adminMetrics.dateRange', 'Date range')}</th>
                <td colSpan={2}>
                  <bdi dir="ltr">
                    {from} – {to}
                  </bdi>
                </td>
              </tr>
            </tbody>
          </table>
        </>
      )}
    </article>
  );
}

export function AdminMetricsDashboard() {
  const t = useT();
  const initialDates = defaultMetricsDates();
  const [fromDate, setFromDate] = useState(initialDates.from);
  const [throughDate, setThroughDate] = useState(initialDates.through);
  const [appliedDates, setAppliedDates] = useState(initialDates);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const window = metricsWindowFromDates(appliedDates.from, appliedDates.through, t);
  const query = useAdminMetrics(window.from, window.to);

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      metricsWindowFromDates(fromDate, throughDate, t);
      setAppliedDates({ from: fromDate, through: throughDate });
      setRangeError(null);
    } catch (error) {
      setRangeError(error instanceof Error ? error.message : t('adminMetrics.error.invalidRange', 'Choose a valid date range.'));
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>{t('adminMetrics.title', 'Success metrics')}</h1>
        <p>
          {t(
            'adminMetrics.subtitle',
            'Operational measures from PRD §10. These are aggregate service metrics, not clinical outcome claims.',
          )}
        </p>
      </header>
      <form className={styles.range} onSubmit={applyRange}>
        <label>
          {t('adminMetrics.from', 'From')}
          <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
        </label>
        <label>
          {t('adminMetrics.through', 'Through')}
          <input type="date" value={throughDate} onChange={(event) => setThroughDate(event.target.value)} />
        </label>
        <button type="submit">{t('adminMetrics.applyRange', 'Apply date range')}</button>
        <p className={styles.timeZone}>
          {t(
            'adminMetrics.timeZone',
            'Day boundaries use {timeZone}; the API aggregates the resulting instants in UTC.',
            { timeZone: window.timeZone },
          )}
        </p>
      </form>
      {rangeError && (
        <p className={styles.rangeError} role="alert">
          {rangeError}
        </p>
      )}
      {query.isLoading && <Skeleton lines={5} label={t('adminMetrics.loading', 'Loading success metrics')} />}
      {query.isError && (
        <InlineError
          title={t('adminMetrics.errorTitle', 'Success metrics could not be loaded')}
          message={t('adminMetrics.errorMessage', 'The dashboard could not retrieve the selected date range.')}
          onRetry={() => void query.refetch()}
        />
      )}
      {query.data && (
        <div className={styles.grid}>
          {METRIC_KEYS.map((metricKey) => (
            <MetricCard
              key={metricKey}
              metricKey={metricKey}
              cell={query.data.metrics[metricKey]}
              minimumCellCount={query.data.minimumCellCount}
              from={appliedDates.from}
              to={appliedDates.through}
            />
          ))}
        </div>
      )}
    </div>
  );
}
