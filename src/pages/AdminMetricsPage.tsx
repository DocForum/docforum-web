import { Link } from 'react-router-dom';
import { AdminMetricsDashboard } from '../features/admin-metrics/components/AdminMetricsDashboard';
import styles from '../features/admin-metrics/components/AdminMetricsDashboard.module.css';
import { useT } from '../i18n/useT';
import { paths } from '../routes/paths';

export function AdminMetricsPage() {
  const t = useT();
  return (
    <>
      <div className={styles.page}>
        <Link to={paths.admin.root}>{t('admin.backToOverview', '← Back to the operations overview')}</Link>
      </div>
      <AdminMetricsDashboard />
    </>
  );
}
