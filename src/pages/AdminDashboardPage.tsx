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
import { useT } from '../i18n/useT';

/** The admin landing page: "what needs attention" across every queue
 * (issue #68). The payments console moved to `/admin/payments/console`.
 *
 * A 404/501 means docforum-core does not serve the overview yet (it is an
 * assumed contract, core#123). That renders a muted explanation plus links to
 * the individual consoles, never an error page — the admin can still work. */
export function AdminDashboardPage() {
  const t = useT();
  const overview = useOperationsOverview();
  const notServed =
    overview.isError &&
    overview.error instanceof ApiError &&
    (overview.error.status === 404 || overview.error.status === 501);

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{t('adminDashboard.title', 'Operations overview')}</h1>
          <p className={styles.muted}>
            {t(
              'adminDashboard.subtitle',
              'What needs attention across the platform. Updates every minute while this tab is open.',
            )}
          </p>
        </div>
        <Button variant="secondary" onClick={() => overview.refetch()} loading={overview.isFetching}>
          {t('adminDashboard.refresh', 'Refresh now')}
        </Button>
      </header>

      {overview.isPending && (
        <div className="card" aria-busy="true">
          <Skeleton lines={4} label={t('adminDashboard.loading', 'Loading the operations overview')} />
        </div>
      )}

      {overview.isError && !notServed && (
        <InlineError
          title={t('adminDashboard.errorTitle', "Couldn't load the operations overview")}
          message={t('adminDashboard.errorMessage', 'The board may be stale. Individual consoles below still work.')}
          onRetry={() => overview.refetch()}
        />
      )}

      {notServed && (
        <div className={`card ${styles.unavailable}`} role="status">
          <h2 className={styles.cardTitle}>
            {t('adminDashboard.unavailableTitle', "The overview isn't available on this deployment yet.")}
          </h2>
          <p>
            {t(
              'adminDashboard.unavailableMessage',
              "docforum-core doesn't serve the aggregated operations endpoint yet, so there are no counts or ages to show. Each queue can still be opened directly from the links below.",
            )}
          </p>
        </div>
      )}

      {overview.data && <OverviewBoard overview={overview.data} now={new Date()} />}

      {overview.data && (
        <p className={styles.muted}>
          {t('adminDashboard.lastUpdated', 'Last updated {time}.', {
            time: formatInstant(overview.data.generatedAt, { hour: '2-digit', minute: '2-digit' }),
          })}
        </p>
      )}

      <section className="card" aria-labelledby="admin-consoles-heading">
        <h2 id="admin-consoles-heading">{t('adminDashboard.consolesTitle', 'Go to a console')}</h2>
        <ul className={styles.footerLinks}>
          <li><Link to={paths.admin.users}>{t('adminDashboard.console.users', 'Users')}</Link></li>
          <li><Link to={paths.admin.paymentsConsole}>{t('adminDashboard.console.payments', 'Payments console')}</Link></li>
          <li><Link to={paths.admin.verifications}>{t('adminDashboard.console.doctorVerifications', 'Doctor verifications')}</Link></li>
          <li><Link to={paths.admin.verification}>{t('adminDashboard.console.specialtyClaims', 'Specialty claims')}</Link></li>
          <li><Link to={paths.admin.referrals}>{t('adminDashboard.console.referrals', 'Referrals')}</Link></li>
          <li><Link to={paths.admin.disputes}>{t('adminDashboard.console.disputes', 'Disputes')}</Link></li>
          <li><Link to={paths.admin.audit}>{t('adminDashboard.console.audit', 'Audit trail')}</Link></li>
          <li><Link to={paths.admin.flags}>{t('adminDashboard.console.flags', 'Feature flags')}</Link></li>
          <li><Link to={paths.admin.catalogs}>{t('adminDashboard.console.catalogs', 'Catalogs')}</Link></li>
          <li><Link to={paths.admin.metrics}>{t('adminDashboard.console.metrics', 'Success metrics')}</Link></li>
          <li><Link to={paths.admin.system}>{t('adminDashboard.console.system', 'System health')}</Link></li>
        </ul>
      </section>
    </div>
  );
}
