import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Spinner } from '../components/Spinner';
import { usePatientReferral } from '../features/referrals/hooks/usePatientReferrals';
import { PATIENT_REFERRAL_STATUS_LABEL } from '../features/referrals/patient-referral-status';
import { formatInstant } from '../i18n/format';
import { paths } from '../routes/paths';
import { ApiError } from '../services/api-client';
import { GUARDIANSHIP_INACTIVE } from '../services/error-catalogue';
import type { PatientReferral } from '../types/models';
import styles from './PatientReferralDetailPage.module.css';

function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return formatInstant(date, { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatAppointment(iso: string): string {
  return formatInstant(iso, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** What became of the referral, in the patient's terms. The doctor's
 * withdrawal reason and the expiry reason are free text from the server and
 * are rendered as plain text inside the page's normal paragraph style. */
function ReferralOutcome({ referral }: { referral: PatientReferral }) {
  const referrer = referral.referringDoctor.fullName;

  switch (referral.status) {
    case 'expired': {
      const expiredOn = formatDate(referral.expiredAt);
      return (
        <>
          <p>
            {expiredOn
              ? `This referral expired on ${expiredOn} without an appointment being booked.`
              : 'This referral expired without an appointment being booked.'}
          </p>
          {referral.expiredReason && (
            <p>
              <span className={styles.reasonLabel}>Why: </span>
              {referral.expiredReason}
            </p>
          )}
          <p className={styles.muted}>
            If you still need to see a specialist, ask {referrer} for a new referral.
          </p>
        </>
      );
    }
    case 'cancelled':
      return (
        <>
          <p>{referrer} withdrew this referral, so it can no longer be used to book.</p>
          {referral.cancelledReason ? (
            <p>
              <span className={styles.reasonLabel}>Their reason: </span>
              {referral.cancelledReason}
            </p>
          ) : (
            <p className={styles.muted}>They didn’t give a reason.</p>
          )}
        </>
      );
    case 'accepted':
    case 'completed': {
      const appointmentId = referral.resultingAppointmentId ?? referral.appointment?.id ?? null;
      return (
        <>
          <p>
            You accepted this referral
            {referral.appointment ? (
              <>
                {' '}and an appointment was booked with <strong>{referral.appointment.doctorName}</strong> for{' '}
                <strong>{formatAppointment(referral.appointment.startsAt)}</strong>.
              </>
            ) : (
              ' and an appointment was booked.'
            )}
          </p>
          {appointmentId && (
            <p>
              <Link className={styles.primaryLink} to={paths.appointment(appointmentId)}>
                View the booked appointment
              </Link>
            </p>
          )}
        </>
      );
    }
    case 'declined':
      return <p>You declined this referral, and {referrer} was told.</p>;
    case 'pending':
    default:
      return (
        <>
          <p>This referral is waiting for your answer. Nothing is booked until you accept it.</p>
          <p>
            <Link className={styles.primaryLink} to={paths.patient.referrals}>
              Accept or decline it on your referrals list
            </Link>
          </p>
        </>
      );
  }
}

/** One referral and what happened to it (issue #527, PRD flow: referral →
 * booked visit). Reads `GET /referrals/:referralId` as the acting-for profile. */
export function PatientReferralDetailPage() {
  const { referralId } = useParams<{ referralId: string }>();
  const query = usePatientReferral(referralId);

  if (query.isPending) {
    return (
      <div className="container">
        <div className="card" aria-busy="true">
          <p>
            <Spinner size={16} /> Loading the referral…
          </p>
        </div>
      </div>
    );
  }

  if (query.isError) {
    const error = query.error;
    const notFound = error instanceof ApiError && error.status === 404;
    const handedOver = error instanceof ApiError && error.status === 403 && error.code === GUARDIANSHIP_INACTIVE;
    return (
      <div className="container">
        <div className="card" role="alert">
          <h1 className={styles.title}>
            {handedOver
              ? 'You can no longer view this referral'
              : notFound
                ? 'We couldn’t find that referral'
                : 'We couldn’t load that referral'}
          </h1>
          <p>
            {handedOver
              ? 'Their account has been handed over, so they now manage their own referrals, bookings and health records. Ask them to sign in to their own account to see it.'
              : notFound
                ? 'It may have been removed, or this link points at a referral that isn’t on this profile.'
                : 'Nothing has changed with your referral. Please try again.'}
          </p>
          <div className={styles.actions}>
            {!notFound && !handedOver && <Button onClick={() => void query.refetch()}>Try again</Button>}
            <Link to={paths.patient.referrals}>All referrals</Link>
          </div>
        </div>
      </div>
    );
  }

  const referral = query.data;
  const sentOn = formatDate(referral.createdAt);

  return (
    <div className="container">
      <p>
        <Link to={paths.patient.referrals}>← All referrals</Link>
      </p>
      <article className="card">
        <h1 className={styles.title}>Referral to {referral.targetSpecialty.name}</h1>

        <dl className={styles.facts}>
          <div>
            <dt>Referred by</dt>
            <dd>{referral.referringDoctor.fullName}</dd>
          </div>
          <div>
            <dt>Referred to</dt>
            <dd>
              {referral.targetDoctor
                ? `${referral.targetDoctor.fullName}, ${referral.targetSpecialty.name}`
                : `Any ${referral.targetSpecialty.name} specialist`}
            </dd>
          </div>
          {sentOn && (
            <div>
              <dt>Sent</dt>
              <dd>{sentOn}</dd>
            </div>
          )}
          <div>
            <dt>Status</dt>
            <dd>{PATIENT_REFERRAL_STATUS_LABEL[referral.status] ?? referral.status}</dd>
          </div>
        </dl>

        {referral.referralNote && (
          <section aria-labelledby="referral-note-heading" className={styles.section}>
            <h2 id="referral-note-heading" className={styles.sectionTitle}>
              Your doctor’s note
            </h2>
            <p>{referral.referralNote}</p>
          </section>
        )}

        <section aria-labelledby="referral-outcome-heading" className={styles.section}>
          <h2 id="referral-outcome-heading" className={styles.sectionTitle}>
            What happened
          </h2>
          <ReferralOutcome referral={referral} />
        </section>
      </article>
    </div>
  );
}
