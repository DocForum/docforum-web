import { Link } from 'react-router-dom';
import { TimeZonePreference } from '../i18n/components/TimeZonePreference';
import { useT } from '../i18n/useT';
import { paths } from '../routes/paths';

export function DoctorSettingsPage() {
  const t = useT();

  return (
    <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div>
        <Link to={paths.doctor.root} style={{ fontSize: 'var(--text-sm)', display: 'inline-block', marginBottom: 'var(--space-3)' }}>
          ← {t('doctor.settings.backToDashboard', 'Back to doctor dashboard')}
        </Link>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', margin: '0 0 var(--space-2)' }}>
          {t('doctor.settings.title', 'Account settings')}
        </h1>
        <p style={{ color: 'var(--color-text-muted)', margin: 0, fontSize: 'var(--text-base)' }}>
          {t('doctor.settings.subtitle', 'Manage your display preferences for the doctor dashboard.')}
        </p>
      </div>

      <TimeZonePreference />
    </div>
  );
}
