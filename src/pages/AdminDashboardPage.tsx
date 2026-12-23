import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { InlineError } from '../components/states/InlineError';
import { Skeleton } from '../components/states/Skeleton';
import { OverviewBoard } from '../features/admin-overview/components/OverviewBoard';
import { useOperationsOverview } from '../features/admin-overview/hooks/useOperationsOverview';
import { ApiError } from '../services/api-client';
import { paths } from '../routes/paths';
import styles from '../features/admin-overview/components/AdminOverview.module.css';
import { formatInstant } from '../i18n/format';

/** The admin landing page: "what needs attention" across every queue
 * (issue #68). The payments console moved to `/admin/payments/console`.
 *
 * A 404/501 means docforum-core does not serve the overview yet (it is an
 * assumed contract, core#123). That renders a muted explanation plus links to
 * the individual consoles, never an error page — the admin can still work. */
export function AdminDashboardPage() {
  const overview = useOperationsOverview();
  const notServed =
    overview.isError &&
    overview.error instanceof ApiError &&
    (overview.error.status === 404 || overview.error.status === 501);

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Operations overview</h1>
          <p className={styles.muted}>
            What needs attention across the platform. Updates every minute while this tab is open.
          </p>
        </div>
        <Button variant="secondary" onClick={() => overview.refetch()} loading={overview.isFetching}>
          Refresh now
        </Button>
      </header>

      {overview.isPending && (
        <div className="card" aria-busy="true">
          <Skeleton lines={4} label="Loading the operations overview" />
        </div>
      )}

      {overview.isError && !notServed && (
        <InlineError
          title="Couldn't load the operations overview"
          message="The board may be stale. Individual consoles below still work."
          onRetry={() => overview.refetch()}
        />
      )}

      {notServed && (
        <div className={`card ${styles.unavailable}`} role="status">
          <h2 className={styles.cardTitle}>The overview isn&apos;t available on this deployment yet.</h2>
          <p>
            docforum-core doesn&apos;t serve the aggregated operations endpoint yet, so there are no counts or ages
            to show. Each queue can still be opened directly from the links below.
          </p>
        </div>
      )}

      {overview.data && <OverviewBoard overview={overview.data} now={new Date()} />}

      {overview.data && (
        <p className={styles.muted}>
          Last updated {formatInstant(overview.data.generatedAt, { hour: '2-digit', minute: '2-digit' })}.
        </p>
      )}

      <section className="card" aria-labelledby="admin-consoles-heading">
        <h2 id="admin-consoles-heading">Go to a console</h2>
        <ul className={styles.footerLinks}>
          <li><Link to={paths.admin.users}>Users</Link></li>
          <li><Link to={paths.admin.paymentsConsole}>Payments console</Link></li>
          <li><Link to={paths.admin.verifications}>Doctor verifications</Link></li>
          <li><Link to={paths.admin.verification}>Specialty claims</Link></li>
          <li><Link to={paths.admin.referrals}>Referrals</Link></li>
          <li><Link to={paths.admin.disputes}>Disputes</Link></li>
          <li><Link to={paths.admin.audit}>Audit trail</Link></li>
          <li><Link to={paths.admin.flags}>Feature flags</Link></li>
          <li><Link to={paths.admin.catalogs}>Catalogs</Link></li>
          <li><Link to={paths.admin.metrics}>Success metrics</Link></li>
          <li><Link to={paths.admin.system}>System health</Link></li>
        </ul>
      </section>
    </div>
  );
}
