import { Link } from 'react-router-dom';
import { useT } from '../i18n/useT';
import styles from './AccountDeletedPage.module.css';

export function AccountDeletedPage() {
  const t = useT();

  return (
    <div className={`container ${styles.page}`}>
      <div className={`card ${styles.card}`}>
        <div className={styles.icon} aria-hidden="true">
          ✓
        </div>
        <h1 className={styles.title}>
          {t('accountDeleted.title', 'Account deleted')}
        </h1>
        <p className={styles.description}>
          {t(
            'accountDeleted.description',
            'Your DocForum account has been successfully closed. Your personal identity credentials have been permanently scrubbed and unlinked from all medical audit logs.',
          )}
        </p>
        <div
          className={styles.notice}
        >
          <strong>{t('accountDeleted.statutoryLabel', 'Statutory Compliance Record:')}</strong>{' '}
          {t(
            'accountDeleted.statutoryBody',
            'As required by clinical and financial recordkeeping regulations, past consultation summaries, orders, and cryptographic escrow transactions remain in de-identified archival storage.',
          )}
        </div>
        <div className={styles.actions}>
          <Link to="/" className={styles.homeLink}>
            {t('accountDeleted.returnHome', 'Return to DocForum homepage →')}
          </Link>
        </div>
      </div>
    </div>
  );
}
