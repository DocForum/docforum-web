import { useId } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useCareThread, useCareThreads } from '../features/care-thread/hooks/useCareThread';
import { CareTimeline } from '../features/care-thread/components/CareTimeline';
import { ActingForBanner } from '../features/dependents/components/ActingForBanner';
import { useT } from '../i18n/useT';
import { paths } from '../routes/paths';
import styles from './CareThreadPage.module.css';

export function CareThreadPage() {
  const { threadId } = useParams<{ threadId?: string }>();
  const { data: threads, isLoading: isLoadingThreads } = useCareThreads();
  const t = useT();
  const episodeLabelId = useId();

  // If a specific threadId is requested, use it; otherwise default to the first thread
  const activeThreadId = threadId ?? threads?.[0]?.id;
  const { data: thread, isLoading: isLoadingThread } = useCareThread(activeThreadId);

  return (
    <div className={`container ${styles.page}`}>
      <ActingForBanner />

      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>
            {t('care.title', 'Care journey timeline')}
          </h1>
          <p className={styles.subtitle}>
            {t(
              'care.subtitle',
              'One continuous thread from initial consultation booking to specialist referral, diagnostic lab orders, and escrow settlement.',
            )}
          </p>
        </div>

        {threads && threads.length > 1 && (
          <div className={styles.episodeSwitcher}>
            <span id={episodeLabelId} className={styles.episodeLabel}>
              {t('care.episode', 'Episode:')}
            </span>
            <nav aria-labelledby={episodeLabelId} className={styles.episodeList}>
              {threads.map((threadItem) => {
                const isActive = threadItem.id === activeThreadId;
                return (
                  <Link
                    key={threadItem.id}
                    to={paths.careThread(threadItem.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`${styles.episodeLink} ${isActive ? styles.episodeLinkActive : ''}`}
                  >
                    {threadItem.title}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      <CareTimeline thread={thread} isLoading={isLoadingThreads || isLoadingThread} />
    </div>
  );
}
