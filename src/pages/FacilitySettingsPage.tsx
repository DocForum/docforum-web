import { Link } from 'react-router-dom';
import { FacilitySettingsView } from '../features/facility-settings/components/FacilitySettingsView';
import { paths } from '../routes/paths';
import styles from '../features/facility-team/components/FacilityTeam.module.css';

export function FacilitySettingsPage() {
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
        <Link to={paths.facility.payments} className={styles.tabLink}>
          Payouts &amp; Escrow
        </Link>
        <Link to={paths.facility.settings} className={`${styles.tabLink} ${styles.tabLinkActive}`}>
          Settings
        </Link>
      </nav>

      <div style={{ marginTop: 'var(--space-6)' }}>
        <FacilitySettingsView />
      </div>
    </div>
  );
}
