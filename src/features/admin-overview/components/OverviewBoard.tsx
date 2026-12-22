import { Link } from 'react-router-dom';
import type { OperationsOverview, OverviewQueueKey } from '../../../types/models';
import { useT } from '../../../i18n/useT';
import { formatAge } from '../age';
import styles from './AdminOverview.module.css';

const QUEUE_LABEL_DEFAULTS: Record<OverviewQueueKey, string> = {
  verifications: 'Doctor verifications',
  stuck_referrals: 'Stuck referrals',
  unrouted_orders: 'Unrouted orders',
  stuck_payments: 'Stuck payments',
  failed_jobs: 'Failed jobs',
  disputes: 'Disputes',
};

interface OverviewBoardProps {
  overview: OperationsOverview;
  now: Date;
}

/**
 * The "what needs attention" board (issue #68): one card per queue with its
 * count, how long the oldest item has waited, and a drill-down link. A queue
 * the backend reports as unavailable is muted, with the reason — it must never
 * turn the board into an error page.
 */
export function OverviewBoard({ overview, now }: OverviewBoardProps) {
  const t = useT();
  return (
    <ul className={styles.grid} aria-label={t('adminOverview.queuesLabel', 'Operational queues')}>
      {overview.queues.map((queue) => {
        const waiting = queue.available && queue.count > 0;
        const defaultLabel = QUEUE_LABEL_DEFAULTS[queue.key];
        const label = queue.label === defaultLabel ? t(`adminOverview.queue.${queue.key}`, defaultLabel) : queue.label;
        const labelLower = label.toLowerCase();
        return (
          <li
            key={queue.key}
            className={`${styles.card} ${!queue.available ? styles.unavailable : ''} ${
              waiting ? styles.attention : styles.clear
            }`}
            data-queue={queue.key}
          >
            <h2 className={styles.cardTitle}>{label}</h2>

            {!queue.available ? (
              <p className={styles.unavailableCopy}>
                {t(
                  'adminOverview.unavailable',
                  '{hasDetail, select, yes {Not reporting right now — {detail}} other {Not reporting right now}} Other queues are unaffected.',
                  { hasDetail: queue.detail ? 'yes' : 'no', detail: queue.detail ?? '' },
                )}
              </p>
            ) : (
              <>
                <p
                  className={styles.count}
                  aria-label={t('adminOverview.waitingCount', '{count} waiting', { count: queue.count })}
                >
                  {queue.count}
                </p>
                <p className={styles.age}>
                  {queue.count === 0
                    ? t('adminOverview.nothingWaiting', 'Nothing waiting')
                    : t('adminOverview.oldestWaiting', 'Oldest waiting: {age}', {
                        age: formatAge(queue.oldestAt, now, t),
                      })}
                </p>
              </>
            )}

            <Link className={styles.cardLink} to={queue.href}>
              {queue.available
                ? t('adminOverview.openQueue', 'Open {queue}', { queue: labelLower })
                : t('adminOverview.openQueueAnyway', 'Open {queue} anyway', { queue: labelLower })}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
