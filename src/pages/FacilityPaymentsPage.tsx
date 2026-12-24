import { Link } from 'react-router-dom';
import { FacilityPayoutLedger } from '../features/payments/components/FacilityPayoutLedger';
import { PayoutBlockedBanner } from '../features/payments/components/PayoutBlockedBanner';
import { paths } from '../routes/paths';
import styles from '../features/facility-team/components/FacilityTeam.module.css';

export function FacilityPaymentsPage() {
  const t = useT();

  return (
    <div className="container" style={{ paddingBottom: 'var(--space-12)' }}>
      <nav className={styles.tabsNav} aria-label="Facility navigation">
        <Link to={paths.facility.root} className={styles.tabLink}>
          Fulfillment Queue
        </Link>
        <Link to={paths.facility.verify} className={styles.tabLink}>
          Verify Order
        </Link>
        <Link to={paths.facility.team} className={styles.tabLink}>
          Team &amp; Staff Accounts
        </Link>
        <Link to={paths.facility.payments} className={`${styles.tabLink} ${styles.tabLinkActive}`}>
          Payouts &amp; Escrow
        </Link>
        <Link to={paths.facility.integrations} className={styles.tabLink}>
          Integrations
        </Link>
        <Link to={paths.facility.insights} className={styles.tabLink}>
          Performance
        </Link>
        <Link to={paths.facility.settings} className={styles.tabLink}>
          Settings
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
