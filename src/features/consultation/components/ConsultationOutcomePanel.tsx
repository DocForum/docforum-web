import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../../components/Button';
import { ErrorSummary, type ErrorSummaryItem } from '../../../components/ErrorSummary';
import { ApiError } from '../../../services/api-client';
import { useAppointment } from '../../appointment/hooks/useAppointment';
import type {
  ConsultationOutcome,
  ConsultationOrderStatus,
  IssuedLabOrder,
  IssuedPrescription,
  ConsultationLabOrder,
  ConsultationPrescription,
  ConsultationReferral,
  PaymentIntentStatus,
  ReferralStatus,
} from '../../../types/models';
import {
  useConsultationForAppointment,
  useCreateConsultation,
  useMyDoctorProfile,
} from '../hooks/useConsultationOrders';
import {
  useCreateConsultationReferral,
  useReferralDoctors,
  useReferralSpecialties,
} from '../hooks/useConsultationOutcome';
import { formatStroops } from '../../../services/payments-service';
import { LabOrderForm, PrescriptionForm } from './OrderForms';
import styles from './ConsultationOutcomePanel.module.css';
import { formatInstant } from '../../../i18n/format';
import { useT, type Translator } from '../../../i18n/useT';
import { paths } from '../../../routes/paths';

function outcomeLabels(t: Translator): Record<ConsultationOutcome, string> {
  return {
    resolved: t('consultation.outcome.resolved', 'Resolved'),
    referred: t('consultation.outcome.referred', 'Referred'),
    follow_up_needed: t('consultation.outcome.follow_up_needed', 'Follow-up needed'),
  };
}

function orderStatusLabel(status: ConsultationOrderStatus, t: Translator): string {
  switch (status) {
    case 'issued':
      return t('consultation.orderStatus.issued', 'Issued');
    case 'partially_fulfilled':
      return t('consultation.orderStatus.partiallyFulfilled', 'Partially fulfilled');
    case 'fulfilled':
      return t('consultation.orderStatus.fulfilled', 'Fulfilled');
    case 'expired':
      return t('consultation.orderStatus.expired', 'Expired');
    case 'superseded':
      return t('consultation.orderStatus.superseded', 'Superseded');
  }
}

function paymentStatusLabel(status: PaymentIntentStatus, t: Translator): string {
  switch (status) {
    case 'created':
      return t('consultation.paymentStatus.created', 'Created');
    case 'awaiting_signature':
      return t('consultation.paymentStatus.awaitingSignature', 'Awaiting signature');
    case 'escrowed':
      return t('consultation.paymentStatus.escrowed', 'Escrowed');
    case 'released':
      return t('consultation.paymentStatus.released', 'Released');
    case 'refunded':
      return t('consultation.paymentStatus.refunded', 'Refunded');
    case 'failed':
      return t('consultation.paymentStatus.failed', 'Failed');
  }
}

function referralStatusLabel(status: ReferralStatus, t: Translator): string {
  switch (status) {
    case 'pending':
      return t('consultation.referralStatus.pending', 'Pending');
    case 'accepted':
      return t('consultation.referralStatus.accepted', 'Accepted');
    case 'declined':
      return t('consultation.referralStatus.declined', 'Declined');
    case 'completed':
      return t('consultation.referralStatus.completed', 'Completed');
    case 'expired':
      return t('consultation.referralStatus.expired', 'Expired');
    case 'cancelled':
      return t('consultation.referralStatus.cancelled', 'Cancelled');
  }
}

function formatDateTime(iso: string) {
  return formatInstant(iso, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface ReferralTargetDraft {
  key: number;
  targetSpecialtyId: string;
  targetDoctorId: string;
  snapshotNotes: string;
}

let nextTargetKey = 1;

function newReferralTarget(): ReferralTargetDraft {
  return {
    key: nextTargetKey++,
    targetSpecialtyId: '',
    targetDoctorId: '',
    snapshotNotes: '',
  };
}

interface ReferralValidation {
  message: string;
  targetKey?: number;
  field?: 'specialty' | 'notes';
}

/** Mirrors the server's atomic batch rules (issue #266) before any request. */
function validateReferralTargets(
  targets: ReferralTargetDraft[],
  t: Translator,
): ReferralValidation | null {
  if (targets.length === 0) {
    return {
      message: t('consultation.referrals.validation.noTargets', 'Add at least one referral target.'),
    };
  }

  for (const target of targets) {
    if (!target.targetSpecialtyId && !target.targetDoctorId) {
      return {
        message: t(
          'consultation.referrals.validation.targetRequired',
          'Each referral target needs a specialty or a doctor.',
        ),
        targetKey: target.key,
        field: 'specialty',
      };
    }
    if (!target.snapshotNotes.trim()) {
      return {
        message: t(
          'consultation.referrals.validation.notesRequired',
          'Snapshot notes are required for every referral target.',
        ),
        targetKey: target.key,
        field: 'notes',
      };
    }
  }

  const keys = targets.map((target) =>
    target.targetDoctorId
      ? `doctor:${target.targetDoctorId}`
      : `specialty:${target.targetSpecialtyId}`,
  );
  if (new Set(keys).size !== keys.length) {
    return {
      message: t('consultation.referrals.validation.duplicateTargets', 'Remove duplicate referral targets.'),
    };
  }

  return null;
}

function referralErrorCopy(error: unknown, t: Translator): string {
  if (error instanceof ApiError) {
    if (error.status === 400 || error.code === 'REFERRAL_DUPLICATE_TARGET') {
      return t(
        'consultation.referrals.error.duplicate',
        'One or more targets are duplicated or invalid. Remove duplicate targets and try again.',
      );
    }
    if (error.status === 422) {
      return error.code === 'REFERRAL_NO_ELIGIBLE_TARGET'
        ? t(
            'consultation.referrals.error.noEligibleDoctor',
            'No eligible doctor could be found for one of these specialties. Choose a specific doctor or try again later.',
          )
        : t(
            'consultation.referrals.error.routingRules',
            'One of these referrals breaks the routing rules. Check the specialty, doctor, and referral limits.',
          );
    }
    if (error.message.trim()) return error.message;
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return t('consultation.referrals.error.generic', 'The referrals could not be created. Try again.');
}

function ReferralTargetRow({
  index,
  target,
  specialties,
  currentDoctorId,
  canRemove,
  validation,
  onChange,
  onRemove,
}: {
  index: number;
  target: ReferralTargetDraft;
  specialties: { id: string; name: string }[];
  currentDoctorId?: string | null;
  canRemove: boolean;
  validation: ReferralValidation | null;
  onChange: (patch: Partial<ReferralTargetDraft>) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const doctorsQuery = useReferralDoctors(target.targetSpecialtyId || null);
  const eligibleDoctors = (doctorsQuery.data ?? []).filter(
    (doctor) => doctor.verificationStatus === 'verified' && doctor.id !== currentDoctorId,
  );
  const specialtyInvalid =
    validation?.targetKey === target.key && validation.field === 'specialty';
  const notesInvalid = validation?.targetKey === target.key && validation.field === 'notes';

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>
        {t('consultation.referralTarget.legend', 'Referral target {number}', {
          number: index + 1,
        })}
      </legend>

      <div className={styles.field}>
        <label htmlFor={`referral-${target.key}-specialty`} className={styles.label}>
          {t('consultation.referralTarget.specialtyLabel', 'Target specialty')}
        </label>
        <select
          id={`referral-${target.key}-specialty`}
          className={styles.select}
          value={target.targetSpecialtyId}
          aria-invalid={specialtyInvalid}
          onChange={(event) =>
            onChange({ targetSpecialtyId: event.target.value, targetDoctorId: '' })
          }
        >
          <option value="">
            {t('consultation.referralTarget.specialtyPlaceholder', 'Choose a specialty')}
          </option>
          {specialties.map((specialty) => (
            <option key={specialty.id} value={specialty.id}>
              {specialty.name}
            </option>
          ))}
        </select>
        {specialties.length === 0 ? (
          <p className={styles.hint}>
            {t(
              'consultation.referralTarget.noSpecialties',
              'No specialties are available to refer to yet.',
            )}
          </p>
        ) : null}
      </div>

      {target.targetSpecialtyId ? (
        <div className={styles.field}>
          <label htmlFor={`referral-${target.key}-doctor`} className={styles.label}>
            {t('consultation.referralTarget.doctorLabel', 'Optional doctor')}
          </label>
          <select
            id={`referral-${target.key}-doctor`}
            className={styles.select}
            value={target.targetDoctorId}
            onChange={(event) => onChange({ targetDoctorId: event.target.value })}
          >
            <option value="">
              {t('consultation.referralTarget.doctorAny', 'Any eligible doctor')}
            </option>
            {eligibleDoctors.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                {doctor.fullName}
              </option>
            ))}
          </select>
          {doctorsQuery.isError ? (
            <p className={styles.hint} role="status">
              {t(
                'consultation.referralTarget.doctorsLoadError',
                'Couldn’t load doctors for this specialty. The referral can still be sent to any eligible doctor.',
              )}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className={styles.field}>
        <label htmlFor={`referral-${target.key}-notes`} className={styles.label}>
          {t('consultation.referralTarget.notesLabel', 'Snapshot notes')}
        </label>
        <textarea
          id={`referral-${target.key}-notes`}
          className={styles.textarea}
          value={target.snapshotNotes}
          aria-invalid={notesInvalid}
          onChange={(event) => onChange({ snapshotNotes: event.target.value })}
          rows={3}
          maxLength={20000}
          placeholder={t(
            'consultation.referralTarget.notesPlaceholder',
            'Why this patient is being referred (PHI — kept out of logs and analytics)',
          )}
        />
      </div>

      {canRemove ? (
        <Button type="button" variant="secondary" onClick={onRemove}>
          {t('consultation.referralTarget.remove', 'Remove target {number}', {
            number: index + 1,
          })}
        </Button>
      ) : null}
    </fieldset>
  );
}

function IssuedOrders({
  issued,
  patientProfileId,
}: {
  issued: (IssuedPrescription | IssuedLabOrder)[];
  patientProfileId?: string;
}) {
  const t = useT();
  if (issued.length === 0) return null;

  const urgencyLabel = (urgency: ConsultationLabOrder['urgency']) =>
    urgency === 'urgent'
      ? t('consultation.labOrder.urgency.urgent', 'Urgent')
      : t('consultation.labOrder.urgency.routine', 'Routine');

  return (
    <section className={styles.issued} aria-labelledby="issued-orders-heading">
      <h3 id="issued-orders-heading">
        {t('consultation.issued.title', 'Issued this session')}
      </h3>
      <ul className={styles.issuedList}>
        {issued.map((order) => {
          const isPrescription = 'items' in order;
          return (
            <li key={order.id} className={styles.issuedCard} id={`issued-order-${order.id}`}>
              <div className={styles.issuedHeader}>
                <p className={styles.issuedTitle}>
                  {t('consultation.issued.titleLine', '{kind} · {detail}', {
                    kind: isPrescription
                      ? t('consultation.issued.kindPrescription', 'Prescription')
                      : t('consultation.issued.kindLabOrder', 'Lab order'),
                    detail: isPrescription
                      ? order.items.map((item) => item.drugName).join(', ')
                      : (order as ConsultationLabOrder).testType,
                  })}
                </p>
                <span className={styles.statusPill}>
                  {orderStatusLabel(order.status, t)}
                </span>
              </div>
              <p className={styles.issuedMeta}>
                {t(
                  'consultation.issued.meta',
                  'Issued {date} · {amount} · Payment intent {status}',
                  {
                    date: formatDateTime(order.createdAt),
                    amount: formatStroops(order.amountStroops, 'XLM'),
                    status: paymentStatusLabel(order.paymentIntent.status, t),
                  },
                )}
              </p>

              <details className={styles.details}>
                <summary>{t('consultation.issued.viewDetails', 'View order details')}</summary>
                <dl className={styles.detailList}>
                  <dt>{t('consultation.issued.orderId', 'Order ID')}</dt>
                  <dd className={styles.mono}>{order.id}</dd>
                  <dt>{t('consultation.issued.facility', 'Facility')}</dt>
                  <dd className={styles.mono}>{order.facilityProfileId}</dd>
                  <dt>{t('consultation.issued.amountStroops', 'Amount (stroops)')}</dt>
                  <dd className={styles.mono}>{order.amountStroops}</dd>
                  {isPrescription ? (
                    <>
                      <dt>{t('consultation.issued.medications', 'Medications')}</dt>
                      <dd>
                        <ol className={styles.itemList}>
                          {(order as ConsultationPrescription).items.map((item) => (
                            <li key={item.id}>
                              {t(
                                'consultation.issued.medicationLine',
                                '{name} — {dosage}, {frequency}, for {duration}',
                                {
                                  name: item.drugName,
                                  dosage: item.dosage,
                                  frequency: item.frequency,
                                  duration: item.duration,
                                },
                              )}
                            </li>
                          ))}
                        </ol>
                      </dd>
                    </>
                  ) : (
                    <>
                      <dt>{t('consultation.issued.urgency', 'Urgency')}</dt>
                      <dd>{urgencyLabel((order as ConsultationLabOrder).urgency)}</dd>
                      <dt>{t('consultation.issued.instructions', 'Instructions')}</dt>
                      <dd>
                        {(order as ConsultationLabOrder).notes ||
                          t('consultation.issued.none', 'None')}
                      </dd>
                    </>
                  )}
                </dl>
              </details>

              <p className={styles.issuedNote}>
                {t(
                  'consultation.issued.appendOnlyNote',
                  'Orders are append-only. To correct one, issue a superseding order from this consultation — issued orders can’t be edited.',
                )}
              </p>

              {patientProfileId && (
                <Link
                  className={styles.issuedLink}
                  to={paths.doctor.patientChart(patientProfileId)}
                >
                  {t('consultation.issued.openChart', 'Open this patient’s chart')}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CreatedReferrals({ referrals }: { referrals: ConsultationReferral[] }) {
  const t = useT();
  if (referrals.length === 0) return null;

  return (
    <section className={styles.issued} aria-labelledby="referrals-created-heading">
      <h3 id="referrals-created-heading">
        {t('consultation.createdReferrals.title', 'Referrals created')}
      </h3>
      <ul className={styles.issuedList}>
        {referrals.map((referral) => (
          <li key={referral.id} className={styles.issuedCard}>
            <div className={styles.issuedHeader}>
              <p className={styles.issuedTitle}>
                {t('consultation.createdReferrals.titleLine', 'Referral to {specialty}', {
                  specialty: referral.targetSpecialty,
                })}
              </p>
              <span className={styles.statusPill}>
                {referralStatusLabel(referral.status, t)}
              </span>
            </div>
            {referral.reason ? <p className={styles.issuedMeta}>{referral.reason}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

interface ConsultationOutcomePanelProps {
  appointmentId: string;
}

/**
 * The consultation's outcome + order issuance (issues #7/#267) and atomic
 * multi-target referrals (issue #266). Closing the visit creates
 * docforum-core's consultation (`POST /orders/consultations`); referrals are
 * then sent as one batch through `POST /consultations/:id/referrals`, and
 * prescriptions/lab orders are issued against the same consultation id.
 */
export function ConsultationOutcomePanel({ appointmentId }: ConsultationOutcomePanelProps) {
  const t = useT();
  const labels = outcomeLabels(t);
  const consultationQuery = useConsultationForAppointment(appointmentId);
  const consultation = consultationQuery.data ?? null;
  const createConsultation = useCreateConsultation(appointmentId);
  const createReferral = useCreateConsultationReferral();
  const doctorProfile = useMyDoctorProfile();
  const appointment = useAppointment(appointmentId);
  const specialtiesQuery = useReferralSpecialties();

  const [outcome, setOutcome] = useState<ConsultationOutcome>('resolved');
  const [notes, setNotes] = useState('');
  const [tab, setTab] = useState<'prescription' | 'lab_order'>('prescription');
  const [issued, setIssued] = useState<(IssuedPrescription | IssuedLabOrder)[]>([]);
  const [targets, setTargets] = useState<ReferralTargetDraft[]>([newReferralTarget()]);
  const [validation, setValidation] = useState<ReferralValidation | null>(null);
  const [referralError, setReferralError] = useState<string | null>(null);
  const [referrals, setReferrals] = useState<ConsultationReferral[]>([]);
  const [submitCount, setSubmitCount] = useState(0);

  const patientProfileId = appointment.data?.patientProfileId;
  const currentDoctorId = doctorProfile.data?.id;
  const verificationStatus = doctorProfile.data?.verificationStatus;
  const isUnverified = verificationStatus != null && verificationStatus !== 'verified';

  const checkReferralTargets = () => {
    const next = validateReferralTargets(targets, t);
    setValidation(next);
    return next === null;
  };

  // Once a close attempt has failed, re-check on every edit so the summary
  // and inline message clear as the problem is fixed.
  const updateTargets = (next: ReferralTargetDraft[]) => {
    setTargets(next);
    if (validation) setValidation(validateReferralTargets(next, t));
  };

  // Error summary (#242): a failed close moves focus to the summary, whose
  // link points at the offending control (or the first target when the
  // problem spans the whole batch, e.g. duplicates).
  const summaryItems: ErrorSummaryItem[] =
    validation && outcome === 'referred' && targets.length > 0
      ? [
          {
            fieldId:
              validation.targetKey !== undefined && validation.field
                ? `referral-${validation.targetKey}-${validation.field}`
                : `referral-${targets[0].key}-specialty`,
            message: validation.message,
          },
        ]
      : [];

  const submitReferrals = async (consultationId: string) => {
    if (!checkReferralTargets()) return;
    setReferralError(null);
    try {
      const created = await createReferral.mutateAsync({
        consultationId,
        input: {
          targets: targets.map((target) => ({
            targetSpecialtyId: target.targetSpecialtyId || undefined,
            targetDoctorId: target.targetDoctorId || undefined,
            snapshotNotes: target.snapshotNotes.trim(),
          })),
        },
      });
      setReferrals(created);
    } catch (error) {
      setReferralError(referralErrorCopy(error, t));
    }
  };

  const handleCloseVisit = async (event: FormEvent) => {
    event.preventDefault();
    setReferralError(null);

    // Validate before closing: referrals are part of the same submission, and
    // a consultation can only be closed once (#266/#267).
    if (outcome === 'referred' && !checkReferralTargets()) {
      setSubmitCount((count) => count + 1);
      return;
    }

    try {
      const created = await createConsultation.mutateAsync({
        outcome,
        notes: notes.trim() ? notes.trim() : null,
      });
      setNotes('');
      if (outcome === 'referred') {
        await submitReferrals(created.id);
      }
    } catch {
      // Surfaced from the mutation's error state below.
    }
  };

  const conflict =
    createConsultation.error instanceof ApiError && createConsultation.error.status === 409;

  return (
    <section className={styles.panel} aria-labelledby="consultation-outcome-heading">
      <header className={styles.header}>
        <div>
          <h2 id="consultation-outcome-heading">
            {t('consultation.panel.title', 'Outcome and orders')}
          </h2>
          <p className={styles.subtitle}>
            {t(
              'consultation.panel.subtitle',
              'Close the consultation once, then issue prescriptions, lab orders or referrals against it.',
            )}
          </p>
        </div>
      </header>

      {isUnverified && (
        <div className={styles.notice} role="status">
          <p className={styles.noticeTitle}>
            {t(
              'consultation.verification.noticeTitle',
              'This profile is {status, select, rejected {not verified} other {still pending verification}}',
              { status: verificationStatus === 'rejected' ? 'rejected' : 'pending' },
            )}
          </p>
          <p>
            {t(
              'consultation.verification.body',
              'docforum-core only lets verified doctors issue orders. You can close the consultation, but prescriptions and lab orders will be rejected until verification is complete.',
            )}
          </p>
          <Link className={styles.alertLink} to={paths.doctor.verification}>
            {t('consultation.verification.checkStatus', 'Check verification status')}
          </Link>
        </div>
      )}

      {!consultation ? (
        <form className={styles.form} onSubmit={handleCloseVisit} noValidate>
          <ErrorSummary items={summaryItems} submitCount={submitCount} />
          <div className={styles.field}>
            <label htmlFor="consultation-outcome" className={styles.label}>
              {t('consultation.form.outcomeLabel', 'Consultation outcome')}
            </label>
            <select
              id="consultation-outcome"
              className={styles.select}
              value={outcome}
              onChange={(event) => {
                setOutcome(event.target.value as ConsultationOutcome);
                setValidation(null);
              }}
            >
              {Object.entries(labels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="consultation-notes" className={styles.label}>
              {t('consultation.form.notesLabel', 'Outcome notes (clinical, stored encrypted)')}
            </label>
            <textarea
              id="consultation-notes"
              className={styles.textarea}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={4}
              maxLength={20000}
              placeholder={t(
                'consultation.form.notesPlaceholder',
                'Optional summary of the visit (PHI — kept out of logs and analytics)',
              )}
            />
          </div>

          {outcome === 'referred' ? (
            <div>
              <p className={styles.hint}>
                {t(
                  'consultation.referrals.batchHint',
                  'One batch creates every referral atomically. Choose a specialty, optionally a specific doctor, and add snapshot notes for each target.',
                )}
              </p>
              {targets.map((target, index) => (
                <ReferralTargetRow
                  key={target.key}
                  index={index}
                  target={target}
                  specialties={specialtiesQuery.data ?? []}
                  currentDoctorId={currentDoctorId}
                  canRemove={targets.length > 1}
                  validation={validation}
                  onChange={(patch) =>
                    updateTargets(
                      targets.map((row) =>
                        row.key === target.key ? { ...row, ...patch } : row,
                      ),
                    )
                  }
                  onRemove={() =>
                    updateTargets(targets.filter((row) => row.key !== target.key))
                  }
                />
              ))}
              <Button
                type="button"
                variant="secondary"
                onClick={() => setTargets((current) => [...current, newReferralTarget()])}
              >
                {t('consultation.referrals.addTarget', 'Add referral target')}
              </Button>
            </div>
          ) : null}

          {validation ? (
            <p className={styles.error} role="alert">
              {validation.message}
            </p>
          ) : null}

          {createConsultation.isError && !conflict && (
            <p className={styles.error} role="alert">
              {createConsultation.error instanceof Error
                ? createConsultation.error.message
                : t('consultation.closeError', 'The consultation could not be closed.')}
            </p>
          )}
          {conflict && (
            <p className={styles.error} role="alert">
              {t(
                'consultation.conflict',
                'This visit already has a consultation — it can only be closed once. Ask an admin to check the record if you need to correct the outcome.',
              )}
            </p>
          )}

          <Button type="submit" loading={createConsultation.isPending}>
            {t('consultation.close', 'Close consultation')}
          </Button>
        </form>
      ) : (
        <>
          <div className={styles.closedSummary}>
            <p>
              <strong>{t('consultation.closed', 'Consultation closed')}</strong> ·{' '}
              {labels[consultation.outcome ?? 'resolved']} · {formatDateTime(consultation.createdAt)}
            </p>
            <p className={styles.mono}>
              {t('consultation.id', 'Consultation ID {id}', { id: consultation.id })}
            </p>
          </div>

          {outcome === 'referred' && referrals.length === 0 ? (
            <div className={styles.alert} role={referralError ? 'alert' : 'status'}>
              <p className={styles.alertTitle}>
                {referralError
                  ? t('consultation.referrals.notCreated', 'Referrals not created')
                  : t('consultation.referrals.creating', 'Creating referrals…')}
              </p>
              {referralError ? (
                <>
                  <p>{referralError}</p>
                  <Button
                    type="button"
                    variant="secondary"
                    loading={createReferral.isPending}
                    onClick={() => void submitReferrals(consultation.id)}
                  >
                    {t('consultation.referrals.retry', 'Retry referrals')}
                  </Button>
                </>
              ) : null}
            </div>
          ) : null}

          <CreatedReferrals referrals={referrals} />

          <div
            className={styles.tabs}
            role="tablist"
            aria-label={t('consultation.tabs.label', 'Order type')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'prescription'}
              className={tab === 'prescription' ? styles.tabActive : styles.tab}
              onClick={() => setTab('prescription')}
            >
              {t('consultation.tabs.prescription', 'Prescription')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'lab_order'}
              className={tab === 'lab_order' ? styles.tabActive : styles.tab}
              onClick={() => setTab('lab_order')}
            >
              {t('consultation.tabs.labOrder', 'Lab order')}
            </button>
          </div>

          <div role="tabpanel">
            {tab === 'prescription' ? (
              <PrescriptionForm
                consultationId={consultation.id}
                onIssued={(order) => setIssued((current) => [...current, order])}
              />
            ) : (
              <LabOrderForm
                consultationId={consultation.id}
                onIssued={(order) => setIssued((current) => [...current, order])}
              />
            )}
          </div>

          <IssuedOrders issued={issued} patientProfileId={patientProfileId} />
        </>
      )}
    </section>
  );
}
