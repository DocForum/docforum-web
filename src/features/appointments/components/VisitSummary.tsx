import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../store/auth-store';
import { useProfileStore } from '../../../store/profile-store';
import * as consultationService from '../../../services/consultation-service';
import { ApiError } from '../../../services/api-client';
import { GUARDIANSHIP_INACTIVE } from '../../../services/error-catalogue';
import { useT } from '../../../i18n/useT';

interface Props {
  appointmentId?: string;
  appointment?: { id: string; patientProfileId?: string };
  patientProfileId?: string;
}

export function VisitSummary({ appointmentId, appointment, patientProfileId }: Props) {
  const t = useT();
  const accessToken = useAuthStore((state) => state.accessToken);
  const selectedProfileId = useProfileStore((state) => state.selectedProfileId);
  const resolvedProfileId = patientProfileId ?? appointment?.patientProfileId ?? selectedProfileId ?? undefined;
  const resolvedAppointmentId = appointmentId ?? appointment?.id;

  const consultationsQuery = useQuery({
    queryKey: ['consultation', 'mine', resolvedProfileId ?? null],
    queryFn: ({ signal }) =>
      consultationService.listMyConsultations(accessToken!, resolvedProfileId, signal),
    enabled: Boolean(accessToken && resolvedAppointmentId),
  });

  const consultationId = consultationsQuery.data?.find(
    (item) => item.appointmentId === resolvedAppointmentId,
  )?.id;

  const detailQuery = useQuery({
    queryKey: ['consultation', 'detail', consultationId, resolvedProfileId ?? null],
    queryFn: ({ signal }) =>
      consultationService.getConsultation(consultationId!, accessToken!, resolvedProfileId, signal),
    enabled: Boolean(accessToken && consultationId),
  });

  if (!resolvedAppointmentId) return null;

  if (consultationsQuery.isPending || (consultationId && detailQuery.isPending)) {
    return <p>{t('appointments.visitSummary.loading', 'Loading visit summary…')}</p>;
  }

  if (consultationsQuery.isError) {
    const error = consultationsQuery.error;
    if (error instanceof ApiError && (error.code === GUARDIANSHIP_INACTIVE || error.status === 403)) {
      return (
        <p>
          {t(
            'appointments.visitSummary.guardianshipInactive',
            'You can no longer act for this person: their account has been handed over.',
          )}
        </p>
      );
    }
    return <p>{t('appointments.visitSummary.error', 'Could not load the visit summary.')}</p>;
  }

  if (!consultationId) {
    return <p>{t('appointments.visitSummary.none', 'No visit summary is available yet.')}</p>;
  }

  const detail = detailQuery.data;
  if (!detail) {
    return <p>{t('appointments.visitSummary.none', 'No visit summary is available yet.')}</p>;
  }

  const outcomeLabel = detail.outcome
    ? t(`consultation.outcome.${detail.outcome}`, detail.outcome)
    : t('appointments.visitSummary.noOutcome', 'No outcome recorded');

  return (
    <section aria-labelledby="visit-summary-heading">
      <h2 id="visit-summary-heading">{t('appointments.visitSummary.title', 'Visit summary')}</h2>
      <p>
        <strong>{t('appointments.visitSummary.outcome', 'Outcome:')}</strong> {outcomeLabel}
      </p>
      {detail.signedAt ? (
        <div>
          <p>{detail.notes}</p>
          <p>{t('consultation.signedAt', 'Signed {date}', { date: detail.signedAt })}</p>
          {detail.addenda.length > 0 && (
            <ul>
              {detail.addenda.map((addendum) => (
                <li key={addendum.id}>
                  {addendum.content}{' '}
                  <small>{addendum.createdAt}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p>
          {t(
            'appointments.visitSummary.unsigned',
            'The doctor’s notes are not signed yet, so they are not available.',
          )}
        </p>
      )}
    </section>
  );
}
