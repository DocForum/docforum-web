import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, useTableUrlState, type ColumnDefinition } from '../components/DataTable';
import { InlineError } from '../components/states/InlineError';
import { ResendVerificationButton } from '../features/auth/components/ResendVerificationButton';
import { useMyConsultations } from '../features/consultation/hooks/useMyConsultations';
import { useErrorText } from '../hooks/useErrorText';
import { ZonedTime } from '../i18n/components/ZonedTime';
import { useT, type Translate } from '../i18n/useT';
import { paths } from '../routes/paths';
import { describeError } from '../services/error-catalogue';
import type { DoctorConsultationSummary } from '../types/models';
import styles from './DoctorConsultationsPage.module.css';

const NO_FILTERS: [] = [];

function outcomeLabel(outcome: DoctorConsultationSummary['outcome'], t: Translate): string {
  switch (outcome) {
    case 'resolved':
      return t('doctorConsultations.outcome.resolved', 'Resolved');
    case 'referred':
      return t('doctorConsultations.outcome.referred', 'Referred');
    case 'follow_up_needed':
      return t('doctorConsultations.outcome.followUp', 'Follow-up needed');
    default:
      return t('doctorConsultations.outcome.none', 'Not recorded');
  }
}

/** The doctor's own past consultations, newest first (issue #419). */
export function DoctorConsultationsPage() {
  const t = useT();
  const errorText = useErrorText();
  const { cursor, setCursor } = useTableUrlState({ id: 'consultations', filters: NO_FILTERS });
  // Cursors only point forward, so "Newer" needs the pages already visited.
  // The URL holds the current one; looking it up here stays right after the
  // browser's back button, and an unknown (bookmarked) one goes to the start.
  const [visited, setVisited] = useState<(string | null)[]>([null]);
  const query = useMyConsultations(cursor);

  function goOlder() {
    const next = query.data?.nextCursor;
    if (!next) return;
    setVisited((pages) => {
      const index = pages.indexOf(cursor);
      return [...(index === -1 ? [null, cursor] : pages.slice(0, index + 1)), next];
    });
    setCursor(next);
  }

  function goNewer() {
    const index = visited.indexOf(cursor);
    setCursor(index > 0 ? visited[index - 1] : null);
  }

  const columns: ColumnDefinition<DoctorConsultationSummary>[] = [
    {
      key: 'date',
      header: t('doctorConsultations.date', 'Date'),
      render: (row) => <ZonedTime value={row.date} />,
    },
    {
      key: 'patient',
      header: t('doctorConsultations.patient', 'Patient'),
      render: (row) => row.patientName,
    },
    {
      key: 'outcome',
      header: t('doctorConsultations.outcome', 'Outcome'),
      render: (row) => outcomeLabel(row.outcome, t),
    },
    {
      key: 'open',
      header: t('doctorConsultations.note', 'Consultation note'),
      render: (row) => (
        <Link
          to={paths.doctor.consultation(row.appointmentId)}
          aria-label={t('doctorConsultations.openNamed', 'Open the consultation with {name}', {
            name: row.patientName,
          })}
        >
          {t('doctorConsultations.open', 'Open')}
        </Link>
      ),
    },
  ];

  const code = query.isError ? describeError(query.error).code : null;
  const error = errorText(query.error);

  return (
    <div className="container">
      <header className={styles.header}>
        <h1>{t('doctorConsultations.title', 'Past consultations')}</h1>
        <p>{t('doctorConsultations.description', 'Visits you have closed, newest first.')}</p>
      </header>

      {code === 'EMAIL_NOT_VERIFIED' ? (
        <section className={styles.verify} aria-labelledby="verify-email-heading">
          <h2 id="verify-email-heading">
            {t('doctorConsultations.verifyTitle', 'Verify your email to see your consultations')}
          </h2>
          <p>{error?.message}</p>
          <ResendVerificationButton
            label={t('errors.actions.resendVerification', 'Resend verification')}
            onAlreadyVerified={() => void query.refetch()}
          />
        </section>
      ) : query.isError ? (
        <InlineError
          title={t('doctorConsultations.loadFailed', 'Your consultations couldn’t be loaded')}
          message={error?.message ?? ''}
          // A stale cursor fails the same way every time; start over instead.
          onRetry={() => (code === 'INVALID_CURSOR' ? setCursor(null) : void query.refetch())}
          retryLabel={t('common.tryAgain', 'Try again')}
        />
      ) : (
        <DataTable
          id="consultations"
          caption={t('doctorConsultations.title', 'Past consultations')}
          columns={columns}
          rows={query.data?.items ?? []}
          rowKey={(row) => row.id}
          isLoading={query.isPending}
          sort={null}
          onSortChange={() => undefined}
          filterValues={{}}
          onFilterChange={() => undefined}
          hasPrev={cursor !== null}
          hasNext={Boolean(query.data?.nextCursor)}
          onPrev={goNewer}
          onNext={goOlder}
        />
      )}
    </div>
  );
}
