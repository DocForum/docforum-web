import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useIntl } from 'react-intl';
import { useKeyboardShortcuts, DEFAULT_SHORTCUTS } from '../hooks/useKeyboardShortcuts';
import { Button } from '../components/Button';
import { CommandPalette, CommandPaletteAction } from '../components/CommandPalette';
import { ShortcutsHelp } from '../components/ShortcutsHelp';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { QueuePanel } from '../features/queue/components/QueuePanel';
import { TodayAppointments } from '../features/doctor-today/components/TodayAppointments';
import { UpcomingAppointments } from '../features/doctor-today/components/UpcomingAppointments';
import { DoctorInbox } from '../features/messaging/components/DoctorInbox';
import { useMyDoctorProfile } from '../features/consultation/hooks/useConsultationOrders';
import { useT } from '../i18n/useT';
import { formatLongZoneName, isValidTimeZone } from '../i18n/time-zone';
import { AbnormalResultsInbox } from '../features/results/components/AbnormalResultsInbox';
import { DoctorOnboarding } from '../features/onboarding/components/DoctorOnboarding';
import styles from './DoctorDashboardPage.module.css';
import { paths } from '../routes/paths';

export function DoctorDashboardPage() {
  const navigate = useNavigate();
  const intl = useIntl();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const t = useT();
  const doctorProfile = useMyDoctorProfile();
  const rawZone = doctorProfile.data?.timeZone;
  const scheduleTimeZone = rawZone && isValidTimeZone(rawZone) ? rawZone : undefined;

  const bindings: Record<string, string> = Object.fromEntries(
    DEFAULT_SHORTCUTS.map((b) => [b.action, b.key]),
  );

  useKeyboardShortcuts({
    bindings,
    onAction: (action) => {
      switch (action) {
        case 'open-palette':
          setPaletteOpen(true);
          break;
        case 'open-help':
          setHelpOpen(true);
          break;
        case 'next-patient':
          // TODO: navigate to next patient in queue
          // For now, just open the palette as placeholder
          setPaletteOpen(true);
          break;
        case 'open-chart':
          // TODO: open patient chart
          // For now, just open the palette as placeholder
          setPaletteOpen(true);
          break;
        case 'sign-note':
          // TODO: sign the current note
          // For now, just open the palette as placeholder
          setPaletteOpen(true);
          break;
        default:
          break;
      }
    },
  });

  const actions: CommandPaletteAction[] = [
    {
      id: 'queue',
      label: t('doctor.action.queue', "Open today's queue"),
      category: 'navigation',
      shortcut: 'mod+1',
      path: '/doctor/messages',
      run: () => {
        setPaletteOpen(false);
        navigate('/doctor/messages');
      },
    },
    {
      id: 'inbox',
      label: t('doctor.action.inbox', 'Open messages inbox'),
      category: 'navigation',
      shortcut: 'mod+2',
      path: '/doctor/messages',
      run: () => {
        setPaletteOpen(false);
        navigate('/doctor/messages');
      },
    },
    {
      id: 'consultation',
      label: t('doctor.action.consultation', 'Start consultation'),
      category: 'context',
      shortcut: 'mod+3',
      path: paths.doctor.root,
      run: () => {
        setPaletteOpen(false);
        // Consultation pages need an appointment id; the queue on the dashboard
        // is where the doctor picks one.
        navigate(paths.doctor.root);
      },
    },
    {
      id: 'insights',
      label: t('doctor.action.insights', 'Open practice insights'),
      category: 'navigation',
      shortcut: 'mod+4',
      path: paths.doctor.insights,
      run: () => {
        setPaletteOpen(false);
        navigate(paths.doctor.insights);
      },
    },
    {
      id: 'abnormal-results',
      label: 'Results needing review',
      category: 'navigation',
      shortcut: 'mod+5',
      run: () => {
        setPaletteOpen(false);
        // No navigation needed; we'll show the section directly
      },
    },
  ];

  return (
    <div className="container">
      <header className={styles.dashboardHeader}>
        <div className={styles.dashboardTitleBlock}>
          <h1>{t('doctor.title', 'Doctor dashboard')}</h1>
          {scheduleTimeZone ? (
            <p className={styles.scheduleZone} title={scheduleTimeZone}>
              {t(
                'doctor.scheduleZone',
                'Your schedule runs on {zone} time ({timeZone}).',
                {
                  zone: formatLongZoneName(scheduleTimeZone, new Date(), intl.locale),
                  timeZone: scheduleTimeZone,
                },
              )}{' '}
              <Link to={paths.doctor.settings} className={styles.settingsLink}>
                {t('doctor.changeTimeZone', 'Change display time zone')}
              </Link>
            </p>
          ) : null}
        </div>
        <div className={styles.dashboardHeaderRight}>
          <Button variant="secondary" onClick={() => navigate(paths.doctor.insights)}>
            {t('doctor.insightsButton', 'Practice insights')}
          </Button>
          <Button variant="secondary" onClick={() => setHelpOpen(true)}>
            {t('doctor.shortcutsButton', 'Shortcuts (?)')}
          </Button>
          <Button onClick={() => setPaletteOpen(true)}>
            {t('doctor.paletteButton', 'Command palette (⌘K)')}
          </Button>
        </div>
      </header>

      <ErrorBoundary level="section">
        <DoctorOnboarding />
      </ErrorBoundary>

      <ErrorBoundary level="section">
        <QueuePanel scheduleTimeZone={scheduleTimeZone} />
      </ErrorBoundary>

      <ErrorBoundary level="section">
        <TodayAppointments scheduleTimeZone={scheduleTimeZone} />
      </ErrorBoundary>

      <ErrorBoundary level="section">
        <UpcomingAppointments />
      </ErrorBoundary>

      <div className={styles.dashboardGrid}>
        <ErrorBoundary level="section">
          <section className={styles.card}>
            <h2>{t('doctor.messagesTitle', 'Messages')}</h2>
            <DoctorInbox />
          </section>
        </ErrorBoundary>
        <ErrorBoundary level="section">
          <section className={styles.card}>
            <AbnormalResultsInbox />
          </section>
        </ErrorBoundary>
      </div>

      <CommandPalette
        actions={actions}
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
      <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} bindings={bindings} />
    </div>
  );
}
