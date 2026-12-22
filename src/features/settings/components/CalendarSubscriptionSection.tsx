import { useState } from 'react';
import { useCalendarFeed, useRotateCalendarToken } from '../hooks/useCalendar';
import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/states/EmptyState';
import { InlineError } from '../../../components/states/InlineError';
import { queryErrorMessage } from '../../../components/states/QueryState';
import { Skeleton } from '../../../components/states/Skeleton';
import { useT } from '../../../i18n/useT';
import styles from './CalendarSubscriptionSection.module.css';

export function CalendarSubscriptionSection() {
  const t = useT();
  const { data: feed, isLoading, error, refetch } = useCalendarFeed();
  const rotateMutation = useRotateCalendarToken();
  const [urlCopied, setUrlCopied] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [revealUrl, setRevealUrl] = useState(false);
  const [rotateConfirm, setRotateConfirm] = useState(false);

  const maskedUrl = feed?.icsUrl
    ? feed.icsUrl.replace(/[^?]/g, '*')
    : '';

  const handleCopy = async () => {
    if (!feed?.icsUrl) return;
    try {
      await navigator.clipboard.writeText(feed.icsUrl);
      setUrlCopied(true);
      setTimeout(() => setUrlCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleRotate = async () => {
    setRotateConfirm(true);
  };

  const handleRotateConfirm = async () => {
    setRotating(true);
    try {
      await rotateMutation.mutateAsync();
      setRotateConfirm(false);
      setRotating(false);
    } catch {
      setRotating(false);
      // error will be shown by mutation
    }
  };

  const handleRotateCancel = () => {
    setRotateConfirm(false);
  };

  if (isLoading) {
    return (
      <Skeleton
        lines={3}
        height="1.5rem"
        label={t('calendarFeed.loading', 'Loading calendar feed')}
      />
    );
  }
  if (error) {
    return (
      <InlineError
        title={t('calendarFeed.loadErrorTitle', "The calendar feed couldn't be loaded")}
        message={queryErrorMessage(error)}
        onRetry={() => void refetch()}
      />
    );
  }
  if (!feed) {
    return (
      <EmptyState
        title={t('calendarFeed.emptyTitle', 'No calendar feed yet')}
        description={t(
          'calendarFeed.emptyDescription',
          "A subscribable feed is created the first time it's requested. Nothing is shared until you add the URL to a calendar.",
        )}
        action={{ label: t('calendarFeed.tryAgain', 'Try again'), onClick: () => void refetch() }}
      />
    );
  }

  return (
    <section className={styles.section}>
      <h2>{t('calendarFeed.title', 'Calendar sync')}</h2>
      <p>
        {t(
          'calendarFeed.description',
          'Add your DocForum appointments to Google Calendar, Outlook, or Apple Calendar. The feed contains appointment times and types (consultation, follow-up, etc.) but does not include patient names or sensitive details.',
        )}
      </p>

      <div className={styles.urlContainer}>
        <label htmlFor="calendar-url">{t('calendarFeed.urlLabel', 'Calendar feed URL')}</label>
        <div className={styles.urlInputWrapper}>
          <input
            id="calendar-url"
            type="text"
            value={revealUrl ? feed.icsUrl : maskedUrl}
            readOnly
            className={styles.urlInput}
          />
          <Button
            variant="secondary"
            onClick={() => setRevealUrl(!revealUrl)}
          >
            {revealUrl
              ? t('calendarFeed.hide', 'Hide')
              : t('calendarFeed.show', 'Show')}
          </Button>
          <Button
            variant="secondary"
            onClick={handleCopy}
            disabled={urlCopied}
          >
            {urlCopied ? t('calendarFeed.copied', 'Copied!') : t('calendarFeed.copy', 'Copy')}
          </Button>
        </div>
      </div>

      <div className={styles.instructions}>
        <h3>{t('calendarFeed.instructionsTitle', 'How to add to your calendar')}</h3>
        <ul>
          <li>
            <strong>{t('calendarFeed.googleLabel', 'Google Calendar:')}</strong>{' '}
            {t(
              'calendarFeed.googleInstructions',
              'In the left sidebar, click "+" next to "Other calendars" → "From URL", paste the URL, and click "Add calendar".',
            )}
          </li>
          <li>
            <strong>{t('calendarFeed.outlookLabel', 'Outlook:')}</strong>{' '}
            {t(
              'calendarFeed.outlookInstructions',
              'Right-click "Other calendars" → "Add calendar" → "From Internet", paste the URL, and subscribe.',
            )}
          </li>
          <li>
            <strong>{t('calendarFeed.appleLabel', 'Apple Calendar:')}</strong>{' '}
            {t(
              'calendarFeed.appleInstructions',
              'File → New Calendar Subscription, paste the URL, and click "Subscribe".',
            )}
          </li>
        </ul>
      </div>

      {rotateConfirm ? (
        <div className={styles.confirmModal}>
          <div className={styles.confirmContent}>
            <h3>{t('calendarFeed.rotateConfirmTitle', 'Rotate calendar feed URL?')}</h3>
            <p>
              {t(
                'calendarFeed.rotateConfirmBody',
                'Rotating will invalidate the current URL. You will need to update the URL in your calendar application(s).',
              )}
            </p>
            <div className={styles.confirmActions}>
              <Button variant="secondary" onClick={handleRotateCancel}>
                {t('calendarFeed.cancel', 'Cancel')}
              </Button>
              <Button
                onClick={handleRotateConfirm}
                loading={rotating}
              >
                {t('calendarFeed.rotateUrl', 'Rotate URL')}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <Button
          variant="secondary"
          onClick={handleRotate}
          disabled={rotateMutation.isPending}
          loading={rotateMutation.isPending}
        >
          {t('calendarFeed.rotateFeedToken', 'Rotate feed token')}
        </Button>
      )}
    </section>
  );
}
