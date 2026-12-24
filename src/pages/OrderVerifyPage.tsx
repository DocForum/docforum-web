import { Link } from 'react-router-dom';
import { OrderVerifyView } from '../features/order-verify/components/OrderVerifyView';
import { paths } from '../routes/paths';
import styles from '../features/facility-team/components/FacilityTeam.module.css';

export function OrderVerifyPage() {
  return (
    <div className="container" style={{ paddingBottom: 'var(--space-12)' }}>
      <nav className={styles.tabsNav} aria-label="Facility navigation">
        <Link to={paths.facility.root} className={styles.tabLink}>
          Fulfillment Queue
        </Link>
        <Link to={paths.facility.verify} className={`${styles.tabLink} ${styles.tabLinkActive}`}>
          Verify Order
        </Link>
        <Link to={paths.facility.team} className={styles.tabLink}>
          Team &amp; Staff Accounts
        </Link>
        <Link to={paths.facility.payments} className={styles.tabLink}>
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

      <div style={{ marginTop: 'var(--space-6)' }}>
        <OrderVerifyView />
      </div>
    </div>
  );
}
