// Patient-facing referral calls (issue #4).
//
// Real but different at docforum-core@584634c (issue #525): core lists a patient's
// referrals at `GET /referrals/mine` → `{referrals, groupedByConsultation}`,
// and accept needs `{availabilitySlotId}`; both tracked by #498. Decline
// matches. See ARCHITECTURE_ESSENTIALS.md "Known assumptions". Per PRD OQ-3 a referral is never auto-booked: nothing here
// creates an appointment implicitly, and accepting is the only call that
// produces one.
//
//   GET  /patients/me/referrals          -> PatientReferralList
//   GET  /referrals/:id                  -> PatientReferral (real: core#307)
//   POST /referrals/:id/accept           -> AcceptReferralResult
//   POST /referrals/:id/decline          -> DeclineReferralResult
//
// Accept answers 409 when the referral was already answered or withdrawn,
// and 404 when it is not this patient's. Both are shown as "someone else
// already acted" rather than a generic failure.
import { apiFetch } from './api-client';
import type {
  AcceptReferralResult,
  DeclineReferralResult,
  PatientReferral,
  PatientReferralList,
} from '../types/models';

export function listMyReferrals(
  accessToken: string,
  signal?: AbortSignal,
): Promise<PatientReferralList> {
  return apiFetch<PatientReferralList>('/patients/me/referrals', { accessToken, signal });
}

/**
 * One referral with its outcome (issue #527): docforum-core's
 * `GET /referrals/:referralId` (core#307), including `expiredAt`,
 * `expiredReason`, `cancelledReason` and `resultingAppointmentId`. A guardian
 * acting for a dependent passes the dependent's `patientProfileId`; `403
 * GUARDIANSHIP_INACTIVE` means that guardianship has been handed over.
 */
export function getReferral(
  referralId: string,
  accessToken: string,
  patientProfileId?: string,
  signal?: AbortSignal,
): Promise<PatientReferral> {
  const query = patientProfileId ? `?patientProfileId=${encodeURIComponent(patientProfileId)}` : '';
  return apiFetch<PatientReferral>(`/referrals/${encodeURIComponent(referralId)}${query}`, {
    accessToken,
    signal,
  });
}

export function acceptReferral(
  referralId: string,
  accessToken: string,
): Promise<AcceptReferralResult> {
  return apiFetch<AcceptReferralResult>(`/referrals/${referralId}/accept`, {
    method: 'POST',
    accessToken,
  });
}

export function declineReferral(
  referralId: string,
  accessToken: string,
): Promise<DeclineReferralResult> {
  return apiFetch<DeclineReferralResult>(`/referrals/${referralId}/decline`, {
    method: 'POST',
    accessToken,
  });
}
