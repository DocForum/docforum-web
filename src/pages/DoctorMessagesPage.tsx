import { Link } from 'react-router-dom';
import { DoctorInbox } from '../features/messaging/components/DoctorInbox';
import { useT } from '../i18n/useT';
import styles from './DoctorMessagesPage.module.css';

/** `/doctor/messages` — the full-page inbox, matching the other doctor pages
 * rather than rendering a bare `<h1>` inside the route table (issue #232). */
export function DoctorMessagesPage() {
  const t = useT();

  return (
    <div className={`container ${styles.page}`}>
      <div className={styles.navigation}>
        <Link
          to="/doctor"
          className={styles.backLink}
        >
          {t('insights.backToDashboard', '← Back to Doctor Dashboard')}
        </Link>
      </div>
      <header className={styles.header}>
        <h1 className={styles.title}>{t('doctor.messagesTitle', 'Messages')}</h1>
        <p
          className={styles.subtitle}
        >
          {t(
            'doctor.messagesSubtitle',
            'Every patient conversation, with unread counts and waiting times.',
          )}
        </p>
      </header>
      <DoctorInbox />
    </div>
  );
}
