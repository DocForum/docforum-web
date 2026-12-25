import type { Schemas } from '@docforum/api-client';
import { api, apiFetch } from './api-client';
import type {
  Consultation,
  CreateConsultationInput,
  ConsultationRecord,
  RecordConsultationInput,
  ConsultationReferral,
  CreateConsultationReferralInput,
  ConsultationIssuedOrder,
  ConsultationOrderInput,
  DoctorConsultationPage,
  PatientConsultation,
  PatientConsultationSummary,
} from '../types/models';

/**
 * Real: `GET /consultations/doctor`. The doctor's own past consultations,
 * newest first, on a keyset cursor (`limit` 1–50, default 20). `403
 * EMAIL_NOT_VERIFIED` until the doctor confirmed their email address.
 */
export function listMyConsultations(
  options: { cursor?: string | null; limit?: number },
  accessToken: string,
  signal?: AbortSignal,
): Promise<DoctorConsultationPage>;
export function listMyConsultations(
  accessToken: string,
  patientProfileId?: string,
  signal?: AbortSignal,
): Promise<PatientConsultationSummary[]>;
export function listMyConsultations(
  accessToken: string,
  signal: AbortSignal,
): Promise<PatientConsultationSummary[]>;
export function listMyConsultations(
  first: string | { cursor?: string | null; limit?: number },
  second?: string | AbortSignal,
  third?: AbortSignal,
): Promise<DoctorConsultationPage | PatientConsultationSummary[]> {
  if (typeof first === 'string') {
    const accessToken = first;
    const patientProfileId = second instanceof AbortSignal ? undefined : (second as string | undefined);
    const signal = (second instanceof AbortSignal ? second : third) as AbortSignal | undefined;
    const query = patientProfileId ? `?patientProfileId=${encodeURIComponent(patientProfileId)}` : '';
    return apiFetch<PatientConsultationSummary[]>(`/consultations/mine${query}`, { accessToken, signal });
  }
  const { cursor, limit = 20 } = first ?? {};
  const accessToken = second as string;
  const signal = third as AbortSignal | undefined;
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set('cursor', cursor);
  return apiFetch<DoctorConsultationPage>(`/consultations/doctor?${params}`, { accessToken, signal });
}

export function getConsultation(
  consultationId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<PatientConsultation>;
export function getConsultation(
  consultationId: string,
  accessToken: string,
  patientProfileId?: string,
  signal?: AbortSignal,
): Promise<PatientConsultation>;
export function getConsultation(
  consultationId: string,
  accessToken: string,
  third?: string | AbortSignal,
  fourth?: AbortSignal,
): Promise<PatientConsultation> {
  const patientProfileId = third instanceof AbortSignal ? undefined : (third as string | undefined);
  const signal = (third instanceof AbortSignal ? third : fourth) as AbortSignal | undefined;
  const query = patientProfileId ? `?patientProfileId=${encodeURIComponent(patientProfileId)}` : '';
  return apiFetch<PatientConsultation>(`/consultations/${encodeURIComponent(consultationId)}${query}`, {
    accessToken,
    signal,
  });
}

export function getConsultationNote(
  appointmentId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<Schemas['ConsultationNote']> {
  return api.consultation.getNote(appointmentId, { accessToken, signal });
}

export function signOffNote(noteId: string, accessToken: string): Promise<Schemas['ConsultationNote']> {
  return api.consultation.signOff(noteId, { accessToken });
}

export function addAddendum(
  noteId: string,
  input: Schemas['AddAddendumInput'],
  accessToken: string,
): Promise<Schemas['ConsultationAddendum']> {
  return api.consultation.addAddendum(noteId, input, { accessToken });
}

/**
 * Closes the visit with a consultation record — the real
 * `POST /orders/consultations` (docforum-core's orders flow). Doctor-only and
 * gated on a verified doctor profile; `409` if the appointment already has
 * one, because a consultation is closed once per appointment.
 */
export function createConsultation(
  input: CreateConsultationInput,
  accessToken: string,
): Promise<Consultation> {
  return apiFetch<Consultation>('/orders/consultations', {
    method: 'POST',
    body: input,
    accessToken,
  });
}

export function recordConsultation(
  appointmentId: string,
  input: RecordConsultationInput,
  accessToken: string,
): Promise<ConsultationRecord> {
  return apiFetch<ConsultationRecord>(`/appointments/${appointmentId}/consultation`, {
    method: 'POST',
    body: input,
    accessToken,
  });
}

export function createConsultationReferral(
  consultationId: string,
  input: CreateConsultationReferralInput,
  accessToken: string,
): Promise<ConsultationReferral[]> {
  return apiFetch<ConsultationReferral[]>(`/consultations/${consultationId}/referrals`, {
    method: 'POST',
    body: input,
    accessToken,
  });
}

export function issueConsultationOrder(
  consultationId: string,
  input: ConsultationOrderInput,
  accessToken: string,
): Promise<ConsultationIssuedOrder> {
  return apiFetch<ConsultationIssuedOrder>(`/consultations/${consultationId}/orders`, {
    method: 'POST',
    body: input,
    accessToken,
  });
}
