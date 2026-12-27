import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '../components/Button';
import { EmptyState } from '../components/states/EmptyState';
import { InlineError } from '../components/states/InlineError';
import { Skeleton } from '../components/states/Skeleton';
import { AccessLogFiltersForm } from '../features/account/components/AccessLogFilters';
import { AccessLogList } from '../features/account/components/AccessLogList';
import { reportConcernHref } from '../features/account/copy';
import { useAccessLog } from '../features/account/hooks/useAccessLog';
import { ApiError } from '../services/api-client';
import type { AccessLogFilters } from '../services/access-log-service';
import { useT } from '../i18n/useT';
import styles from './AccessLogPage.module.css';

export function AccessLogPage() {
  const t = useT();
  const [filters, setFilters] = useState<AccessLogFilters>({});
  const logQuery = useAccessLog(filters);

  const events = logQuery.data?.pages.flatMap((page) => page.events) ?? [];
  const concernHref = reportConcernHref();

  // An empty log is a claim about the patient's privacy, so it is only ever
  // rendered from a response that actually arrived. A failed request says so
  // instead — including when docforum-core#45 has not landed and the route
  // answers 404.
  let body: ReactNode;
  if (events.length > 0) {
    body = <AccessLogList events={events} />;
  } else if (logQuery.isError) {
    body = null;
  } else if (logQuery.isFetching) {
    body = (
      <Skeleton
        lines={5}
        height="2rem"
        label={t('accessLog.loading', 'Loading your access log')}
      />
    );
  } else {
    body = (
      <EmptyState
        title={t('accessLog.emptyTitle', 'No one has opened your record yet.')}
        description={t(
          'accessLog.emptyDescription',
          'When a clinician or facility does, it will appear here with the reason for the visit or order.',
        )}
        action={{ label: t('accessLog.emptyAction', 'Back to care summary'), to: '/patient' }}
      />
    );
  }

  const errorMessage =
    logQuery.error instanceof ApiError && logQuery.error.status === 404
      ? t(
          'accessLog.error.notAvailable',
          'Your access log is not available yet — DocForum has not started recording who opens records for this deployment.',
        )
      : logQuery.error instanceof ApiError
        ? logQuery.error.message
        : t('accessLog.error.loadFailed', 'Your access log could not be loaded.');

  return (
    <div className="container">
      <div className="card">
        <span className="statusPill">{t('accessLog.privacyPill', 'Privacy')}</span>
        <h1 className={styles.title}>{t('accessLog.title', 'Who viewed my records')}</h1>
        <p className={styles.intro}>
          {t(
            'accessLog.intro',
            'DocForum writes down every time a clinician or facility opens your record. This page is that log — only what it actually contains, with the reason for each access.',
          )}
        </p>

        <AccessLogFiltersForm onApply={setFilters} busy={logQuery.isFetching} />

        {logQuery.isError ? (
          <InlineError
            title={
              events.length > 0
                ? t('accessLog.error.olderTitle', "Older entries couldn't be loaded")
                : t('accessLog.error.loadTitle', "Access log couldn't be loaded")
            }
            message={
              events.length > 0
                ? t('accessLog.error.olderMessage', 'Older access log entries could not be loaded.')
                : errorMessage
            }
            onRetry={() => void logQuery.refetch()}
          />
        ) : null}
        {body}

        {logQuery.hasNextPage ? (
          <Button
            variant="secondary"
            className={styles.older}
            onClick={() => logQuery.fetchNextPage()}
            loading={logQuery.isFetchingNextPage}
          >
            {logQuery.isFetchingNextPage
              ? t('accessLog.loadingOlder', 'Loading…')
              : t('accessLog.showOlder', 'Show older entries')}
          </Button>
        ) : null}

        <p className={styles.concern}>
          {concernHref ? (
            <>
              {t('accessLog.concern.prompt', 'Seen something that does not look right?')}{' '}
              <a href={concernHref} rel="noopener noreferrer">
                {t('accessLog.concern.link', 'Report a concern')}
              </a>{' '}
              {t('accessLog.concern.followUp', 'and DocForum will investigate.')}
            </>
          ) : (
            <>
              {t(
                'accessLog.concern.noChannel',
                'Seen something that does not look right? Contact DocForum support to report a concern — no support channel is configured for this deployment yet, so this page will not invent a link.',
              )}
            </>
          )}
        </p>
      </div>
    </div>
  );
}
