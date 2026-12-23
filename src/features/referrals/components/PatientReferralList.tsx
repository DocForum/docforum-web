import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../../components/Button';
import { Dialog } from '../../../components/Dialog';
import { FormError } from '../../../components/FormError';
import { EmptyState } from '../../../components/states/EmptyState';
import { InlineError } from '../../../components/states/InlineError';
import { queryErrorMessage } from '../../../components/states/QueryState';
import { Skeleton } from '../../../components/states/Skeleton';
import { useErrorMessage } from '../../../hooks/useErrorText';
import { ApiError } from '../../../services/api-client';
import type {
  AcceptReferralResult,
  PatientReferral,
  PatientReferralConsultationGroup,
  PatientReferralList,
} from '../../../types/models';
import { paths } from '../../../routes/paths';
import { PATIENT_REFERRAL_STATUS_LABEL as STATUS_LABEL } from '../patient-referral-status';
import {
  useAcceptReferral,
  useDeclineReferral,
  usePatientReferrals,
} from '../hooks/usePatientReferrals';
import { useOpenSlots } from '../../appointments/hooks/useAppointments';
import { selectableSlots } from '../../appointments/slots';
import { SlotPicker } from '../../appointments/components/SlotPicker';
import styles from './PatientReferralList.module.css';
import { formatInstant } from '../../../i18n/format';

function formatAppointment(value: string): string {
  return formatInstant(value, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatVisitDate(value: string): string {
  return formatInstant(value, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** `groupedByConsultation` is the real grouping; fall back to grouping the
 * flat list by `sourceConsultationId` so a response without it still renders
 * one group per visit. */
function visitGroups(data: PatientReferralList): PatientReferralConsultationGroup[] {
  if (data.groupedByConsultation?.length) return data.groupedByConsultation;
  const groups: PatientReferralConsultationGroup[] = [];
  const byId = new Map<string, PatientReferralConsultationGroup>();
  for (const referral of data.referrals) {
    const existing = byId.get(referral.sourceConsultationId);
    if (existing) {
      existing.referrals.push(referral);
      continue;
    }
    const group: PatientReferralConsultationGroup = {
      sourceConsultationId: referral.sourceConsultationId,
      referrals: [referral],
    };
    byId.set(referral.sourceConsultationId, group);
    groups.push(group);
  }
  return groups;
}

function groupDate(group: PatientReferralConsultationGroup): string | null {
  const first = group.referrals[0]?.createdAt;
  return first ? formatVisitDate(first) : null;
}

function AppointmentCreatedPanel({ result }: { result: AcceptReferralResult }) {
  const { appointment } = result;

  return (
    <div className={styles.created} role="status" aria-live="polite">
      <h2 className={styles.createdHeading}>Appointment booked</h2>
      <p>
        Your referral was accepted and DocForum created an appointment with{' '}
        <strong>{appointment.doctorName}</strong> for <strong>{formatAppointment(appointment.startsAt)}</strong>.
      </p>
      <p className={styles.createdNote}>
        You don’t need to re-enter your details — your referral and intake are already on the
        appointment.
      </p>
      <div className={styles.createdActions}>
        <Link className={styles.primaryLink} to={`/appointments/${appointment.id}`}>
          View the appointment
        </Link>
        {appointment.requiresIntake && (
          <Link
            className={styles.secondaryLink}
            to={`/patient/appointments/${appointment.id}/intake`}
          >
            Finish your intake
          </Link>
        )}
      </div>
    </div>
  );
}

function ReferralCard({
  referral,
  onAccept,
  onDecline,
}: {
  referral: PatientReferral;
  onAccept: (referral: PatientReferral) => void;
  onDecline: (referral: PatientReferral) => void;
}) {
  const isPending = referral.status === 'pending';
  const awaitingSpecialist = isPending && !referral.targetDoctorId;

  return (
    <li className={styles.card}>
      <div className={styles.cardHeader}>
        <div>
          <h4 className={styles.specialty}>
            <Link to={paths.patient.referral(referral.id)}>{referral.targetSpecialty.name}</Link>
          </h4>
          <p className={styles.referrer}>
            Referred by {referral.referringDoctor.fullName}
          </p>
        </div>
        <span className={`${styles.status} ${isPending ? styles.statusPending : ''}`}>
          {STATUS_LABEL[referral.status]}
        </span>
      </div>

      {referral.referralNote && <p className={styles.note}>{referral.referralNote}</p>}

      {referral.targetDoctor && (
        <p className={styles.detail}>You’ll be seen by {referral.targetDoctor.fullName}.</p>
      )}

      {referral.appointment && (
        <p className={styles.detail}>
          Appointment: <strong>{formatAppointment(referral.appointment.startsAt)}</strong>
        </p>
      )}

      {awaitingSpecialist && (
        <p className={styles.detail}>
          We’re finding a specialist for this referral. You’ll be able to choose a time once one is
          assigned.
        </p>
      )}

      {isPending ? (
        <div className={styles.actions}>
          {!awaitingSpecialist && (
            <Button onClick={() => onAccept(referral)}>Accept and book appointment</Button>
          )}
          <Button variant="secondary" onClick={() => onDecline(referral)}>
            Decline
          </Button>
        </div>
      ) : (
        <Link className={styles.cardLink} to={paths.patient.referral(referral.id)}>
          See what happened to this referral
        </Link>
      )}
    </li>
  );
}

/**
 * Patient-facing referral screen (issue #4, PRD OQ-3; real routes since
 * #498). A referral is never auto-booked: accepting opens a slot picker for
 * the target doctor (the real `GET /availability/doctors/:id/slots`), the
 * patient picks a time, and `POST /referrals/:id/accept` books that slot in
 * the same transaction. Referrals are grouped by the visit that produced them
 * (`groupedByConsultation`) so one consultation with several referrals is
 * shown together. A specialty-only referral with no target doctor yet cannot
 * be accepted — it says a specialist is being found instead of showing an
 * empty picker.
 */
export function PatientReferralList() {
  const query = usePatientReferrals();
  const acceptMutation = useAcceptReferral();
  const declineMutation = useDeclineReferral();
  const errorMessage = useErrorMessage();

  const [accepting, setAccepting] = useState<PatientReferral | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [confirmDecline, setConfirmDecline] = useState<PatientReferral | null>(null);
  const [accepted, setAccepted] = useState<AcceptReferralResult | null>(null);
  const [declined, setDeclined] = useState(false);

  const slotsQuery = useOpenSlots(accepting?.targetDoctorId ?? undefined);
  const slots = selectableSlots(slotsQuery.data ?? [], { now: new Date() });

  if (query.isPending) {
    return <Skeleton lines={4} label="Loading your referrals" />;
  }

  if (query.isError) {
    return (
      <InlineError
        title="Your referrals couldn’t be loaded"
        message={queryErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const data = query.data;
  const referrals = data.referrals ?? [];
  const groups = visitGroups(data);
  const pendingGroups = groups
    .map((group) => ({
      ...group,
      referrals: group.referrals.filter((referral) => referral.status === 'pending'),
    }))
    .filter((group) => group.referrals.length > 0);
  const answeredGroups = groups
    .map((group) => ({
      ...group,
      referrals: group.referrals.filter((referral) => referral.status !== 'pending'),
    }))
    .filter((group) => group.referrals.length > 0);

  if (referrals.length === 0) {
    return (
      <EmptyState
        title="No referrals waiting for you"
        description="When a doctor refers you to a specialist, it appears here for you to accept or decline. Nothing is booked until you say so."
        action={{ label: 'Find a doctor', to: '/patient/search' }}
      />
    );
  }

  function openAccept(referral: PatientReferral) {
    acceptMutation.reset();
    declineMutation.reset();
    setConfirmDecline(null);
    setAccepted(null);
    setDeclined(false);
    setSelectedSlotId(null);
    setAccepting(referral);
  }

  function openDecline(referral: PatientReferral) {
    acceptMutation.reset();
    declineMutation.reset();
    setAccepting(null);
    setSelectedSlotId(null);
    setConfirmDecline(referral);
  }

  function closeAccept() {
    setAccepting(null);
    setSelectedSlotId(null);
    acceptMutation.reset();
  }

  function closeDecline() {
    setConfirmDecline(null);
    declineMutation.reset();
  }

  function handleAcceptConfirm() {
    if (!accepting || !selectedSlotId) return;
    acceptMutation.mutate(
      { referralId: accepting.id, availabilitySlotId: selectedSlotId },
      {
        onSuccess: (result) => {
          setAccepting(null);
          setSelectedSlotId(null);
          setAccepted(result);
          setDeclined(false);
        },
        onError: (error) => {
          if (error instanceof ApiError && error.status === 409) {
            // The slot went to someone else, or the referral was already
            // answered: clear the choice and refresh both lists.
            setSelectedSlotId(null);
            void slotsQuery.refetch();
            void query.refetch();
          }
        },
      },
    );
  }

  function handleDeclineConfirm() {
    if (!confirmDecline) return;
    declineMutation.mutate(confirmDecline.id, {
      onSuccess: () => {
        setConfirmDecline(null);
        setDeclined(true);
        setAccepted(null);
      },
    });
  }

  const acceptError = acceptMutation.error;
  const acceptConflict =
    acceptError instanceof ApiError && acceptError.status === 409;
  const acceptSlotTaken =
    acceptConflict && acceptError instanceof ApiError && acceptError.code === 'SLOT_TAKEN';
  const acceptErrorMessage = acceptError
    ? acceptSlotTaken
      ? 'That time was just booked by someone else. Pick another time.'
      : acceptConflict
        ? 'Someone already answered this referral. Close this and refresh to see its current state.'
        : errorMessage(acceptError)
    : null;

  const declineError = declineMutation.error;
  const declineConflict =
    declineError instanceof ApiError &&
    (declineError.status === 409 || declineError.status === 404);
  const declineErrorMessage = declineError
    ? declineConflict
      ? 'Someone already answered this referral. Close this and refresh to see its current state.'
      : errorMessage(declineError)
    : null;

  function renderGroups(groupsToRender: PatientReferralConsultationGroup[]) {
    return groupsToRender.map((group) => {
      const date = groupDate(group);
      const headingId = `referral-visit-${group.sourceConsultationId}`;
      return (
        <section key={group.sourceConsultationId} className={styles.visit} aria-labelledby={headingId}>
          <h3 id={headingId} className={styles.visitHeading}>
            {date ? `From your visit on ${date}` : 'From one of your visits'}
          </h3>
          <ul className={styles.list}>
            {group.referrals.map((referral) => (
              <ReferralCard
                key={referral.id}
                referral={referral}
                onAccept={openAccept}
                onDecline={openDecline}
              />
            ))}
          </ul>
        </section>
      );
    });
  }

  return (
    <div className={styles.root}>
      {accepted && <AppointmentCreatedPanel result={accepted} />}

      {declined && (
        <p className={styles.declinedNotice} role="status">
          Referral declined. Your doctor has been told. If you change your mind, ask them to send a
          new referral.
        </p>
      )}

      {pendingGroups.length > 0 && (
        <section aria-labelledby="pending-referrals">
          <h2 id="pending-referrals" className={styles.heading}>
            Waiting for your answer
          </h2>
          {renderGroups(pendingGroups)}
        </section>
      )}

      {answeredGroups.length > 0 && (
        <section aria-labelledby="answered-referrals">
          <h2 id="answered-referrals" className={styles.heading}>
            Already answered
          </h2>
          {renderGroups(answeredGroups)}
        </section>
      )}

      <Dialog
        open={accepting !== null}
        onClose={closeAccept}
        labelledBy="referral-accept-heading"
        describedBy="referral-accept-body"
        overlayClassName={styles.overlay}
        panelClassName={styles.dialog}
      >
        {accepting && (
          <>
            <h2 id="referral-accept-heading" className={styles.dialogHeading}>
              Accept the referral to {accepting.targetSpecialty.name}?
            </h2>
            <p id="referral-accept-body" className={styles.dialogBody}>
              {accepting.targetDoctor
                ? `Choose a time with ${accepting.targetDoctor.fullName}. Accepting books that appointment for you — your referral details and intake go with it, so you won’t have to enter them again.`
                : 'Choose a time with the specialist. Accepting books that appointment for you.'}
            </p>

            {slotsQuery.isError ? (
              <InlineError
                title="Times could not be loaded"
                message="Try again to check this doctor's availability."
                onRetry={() => void slotsQuery.refetch()}
              />
            ) : (
              <SlotPicker
                slots={slots}
                selectedSlotId={selectedSlotId}
                onSelect={(slotId) => {
                  setSelectedSlotId(slotId);
                  acceptMutation.reset();
                }}
                isLoading={slotsQuery.isLoading || slotsQuery.isFetching}
                disabled={acceptMutation.isPending}
                emptyMessage="No open times with this specialist right now. New times show up as soon as the doctor adds them."
              />
            )}

            <FormError message={acceptErrorMessage} />

            <div className={styles.dialogActions}>
              <Button
                onClick={handleAcceptConfirm}
                loading={acceptMutation.isPending}
                disabled={!selectedSlotId || slotsQuery.isLoading}
              >
                Accept and book appointment
              </Button>
              <Button variant="secondary" onClick={closeAccept} disabled={acceptMutation.isPending}>
                Cancel
              </Button>
            </div>
          </>
        )}
      </Dialog>

      <Dialog
        open={confirmDecline !== null}
        onClose={closeDecline}
        labelledBy="referral-confirm-heading"
        describedBy="referral-confirm-body"
        overlayClassName={styles.overlay}
        panelClassName={styles.dialog}
      >
        {confirmDecline && (
          <>
            <h2 id="referral-confirm-heading" className={styles.dialogHeading}>
              Decline the referral to {confirmDecline.targetSpecialty.name}?
            </h2>
            <p id="referral-confirm-body" className={styles.dialogBody}>
              Declining closes this referral. No appointment is booked, and your doctor will be told.
              You can ask them for a new referral later.
            </p>

            <FormError message={declineErrorMessage} />

            <div className={styles.dialogActions}>
              <Button
                onClick={handleDeclineConfirm}
                loading={declineMutation.isPending}
                variant="danger"
              >
                Decline referral
              </Button>
              <Button
                variant="secondary"
                onClick={closeDecline}
                disabled={declineMutation.isPending}
              >
                Cancel
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}
