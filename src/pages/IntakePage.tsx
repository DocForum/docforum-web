import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../components/states/EmptyState';
import { InlineError } from '../components/states/InlineError';
import { queryErrorMessage } from '../components/states/QueryState';
import { Skeleton } from '../components/states/Skeleton';
import { IntakeForm } from '../features/booking/components/IntakeForm';
import { useAppointmentDetail } from '../features/appointments/hooks/useAppointments';
import type { SubmittedIntake } from '../types/models';
import { formatInstant } from '../i18n/format';
import styles from './IntakePage.module.css';

function formatSlot(start: string): string {
  return formatInstant(start, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** The page's single <h1>, shown in every state (issue #238). */
function IntakeTitle() {
  return <h1 className={styles.title}>Your intake</h1>;
}

/** `/patient/appointments/:appointmentId/intake` (issue #36). */
export function IntakePage() {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const detail = useAppointmentDetail(appointmentId);
  const [submitted, setSubmitted] = useState<SubmittedIntake | null>(null);

  if (detail.isPending) {
    return (
      <div className="container">
        <IntakeTitle />
        <Skeleton lines={5} label="Loading your appointment" />
      </div>
    );
  }

  if (detail.isError) {
    return (
      <div className="container">
        <IntakeTitle />
        <InlineError
          title="Your appointment couldn’t be loaded"
          message={queryErrorMessage(detail.error)}
          onRetry={() => void detail.refetch()}
        />
      </div>
    );
  }

  const appointment = detail.data;
  if (!appointment) {
    return (
      <div className="container">
        <IntakeTitle />
        <EmptyState
          title="We couldn’t find that appointment"
          description="It may have been cancelled, or the link points at an appointment that isn’t yours."
          action={{ label: 'Back to your care summary', to: '/patient' }}
        />
      </div>
    );
  }

  const slot = appointment.availabilitySlot;
  const slotExpired =
    appointment.status === 'cancelled' ||
    appointment.status === 'no_show' ||
    Date.parse(slot.startTime) <= Date.now();

  return (
    <div className="container">
      <p>
        <Link to={`/appointments/${appointment.id}`}>← Back to your appointment</Link>
      </p>

      <div className="card">
        <IntakeTitle />
        <p className={styles.description}>
          {formatSlot(slot.startTime)}. This saves your clinician time and means you won’t be asked
          the same questions at the visit.
        </p>

        {submitted ? (
          <div role="status" className={styles.section}>
            <h2 className={styles.sectionTitle}>
              Intake submitted
            </h2>
            <p>Your clinician can see your answers now. You can still edit your health profile any time.</p>
            <p>
              <Link to={`/appointments/${appointment.id}`}>Back to your appointment</Link>
            </p>
          </div>
        ) : slotExpired ? (
          <div role="status" className={styles.section}>
            <h2 className={styles.sectionTitle}>
              This slot is no longer available
            </h2>
            <p>
              The appointment can’t take an intake any more. Your answers are still saved in this
              tab — pick a new time and they’ll be waiting for you.
            </p>
            <p>
              <Link to={`/appointments/${appointment.id}`}>Pick a new time</Link>
              {' · '}
              <Link to="/patient/search">Find another doctor</Link>
            </p>
          </div>
        ) : appointment.intake ? (
          <div role="status" className={styles.section}>
            <h2 className={styles.sectionTitle}>
              Intake already submitted
            </h2>
            <p>You’ve already sent your answers for this appointment.</p>
            <p>
              <Link to={`/appointments/${appointment.id}`}>Back to your appointment</Link>
            </p>
          </div>
        ) : (
          <div className={styles.section}>
            <IntakeForm
              slotId={slot.id}
              appointmentId={appointment.id}
              onSubmitted={setSubmitted}
            />
          </div>
        )}
      </div>
    </div>
  );
}
