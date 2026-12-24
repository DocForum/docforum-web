import { useEffect, useState } from 'react';
import { useT } from '../../../i18n/useT';
import { usePendingWalletLinks } from '../hooks/usePendingWalletLinks';
import { InlineError } from '../../../components/states/InlineError';
import { Skeleton } from '../../../components/states/Skeleton';
import { EmptyState } from '../../../components/states/EmptyState';
import styles from './PendingWalletLinks.module.css';

function truncateMiddle(value: string, head = 6, tail = 6): string {
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

function minutesUntil(iso: string): number {
  return Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 60000));
}

export function PendingWalletLinks() {
  const t = useT();
  const query = usePendingWalletLinks();
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), 60000);
    return () => window.clearInterval(id);
  }, []);

  if (query.isPending) {
    return <Skeleton lines={3} label={t('admin.pendingWalletLinks.loading', 'Loading pending payout changes')} />;
  }

  if (query.isError) {
    return (
      <InlineError
        title={t('admin.pendingWalletLinks.errorTitle', 'Could not load pending payout changes')}
        message={query.error?.message ?? t('admin.pendingWalletLinks.error', 'Try again.')}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const items = query.data ?? [];

  if (items.length === 0) {
    return (
      <EmptyState
        title={t('admin.pendingWalletLinks.empty', 'No payout changes waiting')}
        description={t(
          'admin.pendingWalletLinks.emptyDescription',
          'Facility payout wallet changes still in their cool-down appear here for review.',
        )}
        action={{ label: t('common.refresh', 'Refresh'), onClick: () => void query.refetch() }}
      />
    );
  }

  return (
    <section className={styles.section} aria-labelledby="pending-wallet-links-heading">
      <h2 id="pending-wallet-links-heading">
        {t('admin.pendingWalletLinks.title', 'Pending payout changes')}
      </h2>
      <ul className={styles.list}>
        {items.map((item, index) => (
          <li key={`${item.facilityName}-${item.linkedAt}-${index}`} className={styles.item}>
            <div className={styles.row}>
              <strong>{item.facilityName}</strong>
              <span className={styles.countdown} aria-live="off">
                {t('admin.pendingWalletLinks.untilEffective', 'Effective in {minutes} min', {
                  minutes: minutesUntil(item.effectiveAt),
                })}
              </span>
            </div>
            <div className={styles.addresses}>
              <span>
                {t('admin.pendingWalletLinks.previous', 'Previous:')}{' '}
                <code title={item.previousStellarPublicKey}>{truncateMiddle(item.previousStellarPublicKey)}</code>
              </span>
              <span>
                {t('admin.pendingWalletLinks.new', 'New:')}{' '}
                <code title={item.newStellarPublicKey}>{truncateMiddle(item.newStellarPublicKey)}</code>
              </span>
            </div>
            <div className={styles.meta}>
              {t('admin.pendingWalletLinks.linkedAt', 'Linked {date}', { date: item.linkedAt })}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
