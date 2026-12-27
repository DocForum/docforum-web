import { Link } from 'react-router-dom';
import { FacilityPayoutLedger } from '../features/payments/components/FacilityPayoutLedger';
import { PayoutBlockedBanner } from '../features/payments/components/PayoutBlockedBanner';
import { useT } from '../i18n/useT';
import { paths } from '../routes/paths';
import styles from '../features/facility-team/components/FacilityTeam.module.css';

export function FacilityPaymentsPage() {
  const t = useT();

  return (
    <div className="container" style={{ paddingBottom: 'var(--space-12)' }}>
      <nav
        className={styles.tabsNav}
        aria-label={t('facilityPayments.navigationAria', 'Facility navigation')}
      >
        <Link to={paths.facility.root} className={styles.tabLink}>
          {t('facilityPayments.tabs.queue', 'Fulfillment Queue')}
        </Link>
        <Link to={paths.facility.verify} className={styles.tabLink}>
          {t('facilityPayments.tabs.verify', 'Verify Order')}
        </Link>
        <Link to={paths.facility.team} className={styles.tabLink}>
          {t('facilityPayments.tabs.team', 'Team & Staff Accounts')}
        </Link>
        <Link to={paths.facility.payments} className={`${styles.tabLink} ${styles.tabLinkActive}`}>
          {t('facilityPayments.tabs.payments', 'Payouts & Escrow')}
        </Link>
        <Link to={paths.facility.integrations} className={styles.tabLink}>
          {t('facilityPayments.tabs.integrations', 'Integrations')}
        </Link>
        <Link to={paths.facility.insights} className={styles.tabLink}>
          {t('facilityPayments.tabs.performance', 'Performance')}
        </Link>
        <Link to={paths.facility.settings} className={styles.tabLink}>
          {t('facilityPayments.tabs.settings', 'Settings')}
        </Link>
      </nav>

      <div
        style={{
          marginTop: 'var(--space-6)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-6)',
        }}
      >
        <PayoutBlockedBanner />
        <FacilityPayoutLedger />
      </div>
    </div>
  );
}
