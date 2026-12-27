// Patient-facing referral calls (issue #4, real routes since #498).
//
// Real contracts against docforum-core:
//
//   GET  /referrals/mine?patientProfileId=  -> { referrals, groupedByConsultation }
//   GET  /referrals/:id                     -> PatientReferral (real: core#307)
//   POST /referrals/:id/accept              -> AcceptReferralResult
//   POST /referrals/:id/decline             -> DeclineReferralResult
//
// A guardian acting for a dependent passes that dependent's `patientProfileId`
// (query on the list, body on accept and decline). Accepting requires an
// `availabilitySlotId`: core books the appointment with the target doctor in
// the same transaction. Per PRD OQ-3 a referral is never auto-booked — the
// patient always picks the time.
//
// Accept answers 409 when the referral was already answered or withdrawn, or
// when the chosen slot was taken; 404 when the referral is not this patient's;
// 403 GUARDIANSHIP_INACTIVE when the guardian can no longer act for the
// dependent. All are shown as specific messages, never a generic failure.
import { apiFetch } from './api-client';
import type {
  AcceptReferralResult,
  DeclineReferralResult,
  PatientReferral,
  PatientReferralList,
} from '../types/models';

export function listMyReferrals(
  accessToken: string,
  patientProfileId?: string,
  signal?: AbortSignal,
): Promise<PatientReferralList> {
  const query = patientProfileId ? `?patientProfileId=${encodeURIComponent(patientProfileId)}` : '';
  return apiFetch<PatientReferralList>(`/referrals/mine${query}`, { accessToken, signal });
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

export interface AcceptReferralInput {
  availabilitySlotId: string;
  patientProfileId?: string;
}

export function acceptReferral(
  referralId: string,
  input: AcceptReferralInput,
  accessToken: string,
): Promise<AcceptReferralResult> {
  const body: AcceptReferralInput = { availabilitySlotId: input.availabilitySlotId };
  if (input.patientProfileId) body.patientProfileId = input.patientProfileId;
  return apiFetch<AcceptReferralResult>(`/referrals/${encodeURIComponent(referralId)}/accept`, {
    method: 'POST',
    body,
    accessToken,
  });
}

export function declineReferral(
  referralId: string,
  accessToken: string,
  patientProfileId?: string,
): Promise<DeclineReferralResult> {
  return apiFetch<DeclineReferralResult>(`/referrals/${encodeURIComponent(referralId)}/decline`, {
    method: 'POST',
    body: patientProfileId ? { patientProfileId } : {},
    accessToken,
  });
}
