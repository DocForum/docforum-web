import { Link, useParams } from 'react-router-dom';
import { Spinner } from '../components/Spinner';
import { Button } from '../components/Button';
import { ResultFlagBadge } from '../features/results/lab/components/ResultFlagBadge';
import { LabResultViewer } from '../features/results/lab/components/LabResultViewer';
import {
  acknowledgementCopy,
  canViewFile,
  flagExplanation,
  statusLabel,
  valueFlagLabel,
} from '../features/results/lab/flags';
import { useLabResult } from '../features/results/lab/hooks/useLabResults';
import { ApiError } from '../services/api-client';
import { paths } from '../routes/paths';
import styles from '../features/results/lab/components/LabResults.module.css';
import { formatInstant } from '../i18n/format';
import { useT, type Translator } from '../i18n/useT';

function formatDate(iso: string | null | undefined, t: Translator): string {
  if (!iso) return t('labResults.dateUnavailable', 'Date unavailable');
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return t('labResults.dateUnavailable', 'Date unavailable');
  return formatInstant(date, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Lab result detail (issue #24): summary, doctor-notified reassurance for
 * flagged values, an accessible values table, and a lazy in-app viewer. */
export function LabResultDetailPage() {
  const t = useT();
  const { resultId } = useParams<{ resultId: string }>();
  const query = useLabResult(resultId ?? '');

  if (query.isPending) {
    return (
      <div className="container">
        <div className="card" aria-busy="true">
          <p>
            <Spinner size={16} /> {t('labResultDetail.loading', 'Loading your result…')}
          </p>
        </div>
      </div>
    );
  }

  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="container">
        <div className="card" role="alert">
          <h1 className={styles.title}>
            {notFound
              ? t('labResultDetail.notFoundTitle', "We couldn't find that result")
              : t('labResultDetail.loadErrorTitle', "We couldn't load that result")}
          </h1>
          <p>
            {notFound
              ? t(
                  'labResultDetail.notFoundBody',
                  'It may have been removed, or this link points at a result that is not on your account.',
                )
              : t(
                  'labResultDetail.loadErrorBody',
                  'Nothing has changed — your result is still safe. Please try again.',
                )}
          </p>
          <div className={styles.viewerButtons}>
            {!notFound && (
              <Button onClick={() => query.refetch()}>
                {t('labResultDetail.tryAgain', 'Try again')}
              </Button>
            )}
            <Link to={paths.patient.results}>{t('labResultDetail.allResults', 'All lab results')}</Link>
          </div>
        </div>
      </div>
    );
  }

  const result = query.data;
  if (!result) {
    return (
      <div className="container">
        <div className="card">
          <h1 className={styles.title}>{t('labResultDetail.title', 'Lab result')}</h1>
          <p>
            {t('labResultDetail.missingBody', "We couldn't find that result on your account.")}
          </p>
          <Link to={paths.patient.results}>{t('labResultDetail.allResults', 'All lab results')}</Link>
        </div>
      </div>
    );
  }

  const nextStep = acknowledgementCopy(result.acknowledgement, result.flag, t);
  const viewable = canViewFile(result.status) && result.file;

  return (
    <div className={`container ${styles.page}`}>
      <div className={styles.header}>
        <Link to={paths.patient.results}>{t('labResultDetail.back', '← All lab results')}</Link>
        <div className={styles.itemHead}>
          <h1 className={styles.title}>{result.testName}</h1>
          <ResultFlagBadge flag={result.flag} />
        </div>
        <p className={styles.muted}>
          {result.facilityName} ·{' '}
          {t('labResultDetail.resulted', 'Resulted {date}', {
            date: formatDate(result.resultedAt, t),
          })}
          {result.doctorName && (
            <> · {t('labResultDetail.orderedBy', 'Ordered by {doctor}', { doctor: result.doctorName })}</>
          )}
        </p>
      </div>

      <div className="card">
        <dl className={styles.details}>
          <dt>{t('labResultDetail.status', 'Status')}</dt>
          <dd>{statusLabel(result.status, t)}</dd>
          <dt>{t('labResultDetail.summary', 'Summary')}</dt>
          <dd>{result.summary}</dd>
          <dt>{t('labResultDetail.whatThisMeans', 'What this means')}</dt>
          <dd>{flagExplanation(result.flag, t)}</dd>
        </dl>

        {nextStep && (
          <div className={`${styles.acknowledgement} ${styles[`tone_${nextStep.tone}`]}`} role="status">
            <h2>{nextStep.heading}</h2>
            <p>{nextStep.body}</p>
          </div>
        )}

        {result.status === 'held' && (
          <p className={styles.heldNote}>
            {t(
              'labResultDetail.heldNote',
              'This result is held until your doctor reviews it. That is a routine safety step for some results — it does not mean something is wrong. The report will appear here once it is released.',
            )}
          </p>
        )}

        {result.status === 'pending' && (
          <p className={styles.heldNote}>
            {t(
              'labResultDetail.pendingNote',
              'The lab has not released this result yet. You will see it here as soon as it is ready — there is nothing you need to do.',
            )}
          </p>
        )}

        {/* A held result is withheld until review — values and file both
            stay hidden, even if the API sent them. */}
        {result.values.length > 0 && canViewFile(result.status) && (
          <div className={styles.tableScroll}>
            <table className={styles.values}>
              <caption>{t('labResultDetail.valuesCaption', 'Measured values')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('labResultDetail.colTest', 'Test')}</th>
                  <th scope="col" className={styles.numeric}>
                    {t('labResultDetail.colResult', 'Result')}
                  </th>
                  <th scope="col">{t('labResultDetail.colUnit', 'Unit')}</th>
                  <th scope="col">{t('labResultDetail.colReferenceRange', 'Reference range')}</th>
                  <th scope="col">{t('labResultDetail.colFlag', 'Flag')}</th>
                </tr>
              </thead>
              <tbody>
                {result.values.map((value) => (
                  <tr
                    key={`${value.name}-${value.value}`}
                    className={
                      value.flag === 'critical'
                        ? styles.rowCritical
                        : value.flag === 'abnormal'
                          ? styles.rowFlagged
                          : undefined
                    }
                  >
                    <th scope="row">{value.name}</th>
                    <td className={styles.numeric}>{value.value}</td>
                    <td>{value.unit ?? '—'}</td>
                    <td>{value.referenceRange ?? '—'}</td>
                    <td>{valueFlagLabel(value.flag, t)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {viewable && result.file && <LabResultViewer resultId={result.id} file={result.file} />}
      </div>
    </div>
  );
}
