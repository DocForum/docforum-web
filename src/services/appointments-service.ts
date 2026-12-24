// Appointments calls to docforum-core.
//
// `GET /appointments/mine`, `GET /appointments/:id/queue`, and
// `POST /appointments/:id/check-in` are REAL endpoints served by docforum-core.
//
// Nothing here needs the patient's own `patientProfileId`: core scopes
// `/appointments/mine` from the session, which is why the patient-facing
// endpoints in #32/#34/#37 are all built as `me`-scoped calls (the frontend
// has no way to learn that id — documented gap).
//
// Additional reads/writes for the appointment detail page (issue #14):
//   GET  /availability/doctors/:doctorProfileId/slots        (real)
//   POST /appointments/:id/reschedule                        (assumed, core#55)
//   GET  /doctors/:doctorProfileId                           (assumed, core#23)
import { apiFetch } from './api-client';
import type {
  AppointmentQueue,
  AvailabilitySlot,
  BookAppointmentInput,
  BookedAppointment,
  CancellationPolicy,
  CancelAppointmentInput,
  CancelledAppointment,
  CreateIntakeInput,
  DoctorProfile,
  IntakeRecord,
  PatientAppointment,
} from '../types/models';

export function listMyAppointments(
  accessToken: string,
  signal?: AbortSignal,
  patientProfileId?: string,
): Promise<PatientAppointment[]> {
  const query = patientProfileId ? `?patientProfileId=${encodeURIComponent(patientProfileId)}` : '';
  return apiFetch<PatientAppointment[]>(`/appointments/mine${query}`, { accessToken, signal });
}

/** REAL (Phase 1 intake module): creates a structured intake record for the
 * caller's own patient profile. Must happen before the booking is confirmed
 * (PRD FR-5); the two writes are separate calls because core's
 * `POST /appointments` does not accept an intake id yet. */
export function createIntake(
  input: CreateIntakeInput,
  accessToken: string,
  signal?: AbortSignal,
): Promise<IntakeRecord> {
  return apiFetch<IntakeRecord>('/intake', { method: 'POST', body: input, accessToken, signal });
}

/** REAL, concurrency-critical booking write. `409` means the slot stopped
 * being open between the read and this call — the caller must say that
 * explicitly and let the patient pick another time, never treat it as a
 * generic failure. */
export function bookAppointment(
  input: BookAppointmentInput,
  accessToken: string,
): Promise<BookedAppointment> {
  return apiFetch<BookedAppointment>('/appointments', {
    method: 'POST',
    body: input,
    accessToken,
  });
}

/** REAL: `GET /appointments/:id/queue` — returns `{ position, estimatedWaitMinutes, checkedInAt, startedAt }`. */
export function getAppointmentQueue(appointmentId: string, accessToken: string, signal?: AbortSignal): Promise<AppointmentQueue> {
  return apiFetch<AppointmentQueue>(`/appointments/${appointmentId}/queue`, { accessToken, signal });
}

/** REAL: `POST /appointments/:id/check-in` — allowed within the check-in
 * window either side of the slot start; answers `409` outside it or when
 * already checked in. */
export function checkIn(appointmentId: string, accessToken: string): Promise<AppointmentQueue> {
  return apiFetch<AppointmentQueue>(`/appointments/${appointmentId}/check-in`, { method: 'POST', accessToken });
}

/** The same doctor's open, future slots, ascending. Public by design — the
 * backend deliberately requires no auth for availability. */
export function getOpenSlots(
  doctorProfileId: string,
  range?: { from: string; to: string },
  signal?: AbortSignal,
): Promise<AvailabilitySlot[]> {
  const query = new URLSearchParams();
  if (range) {
    query.set('from', range.from);
    query.set('to', range.to);
  }
  const suffix = query.size > 0 ? `?${query.toString()}` : '';
  return apiFetch<AvailabilitySlot[]>(`/availability/doctors/${doctorProfileId}/slots${suffix}`, { signal });
}

/** ASSUMED: docforum-core has no public clinician read yet (its #23), so
 * `/appointments/mine` can only tell us `doctorProfileId`. Until that lands the
 * page falls back to a labelled "name unavailable" state — it never invents a
 * clinician name. A 404/403 here is a contract gap, not an error page. */
export function getDoctorProfile(doctorProfileId: string, accessToken: string): Promise<DoctorProfile> {
  return apiFetch<DoctorProfile>(`/doctors/${doctorProfileId}`, { accessToken });
}

/** ASSUMED (docforum-core#55): atomic swap — claim the new slot and release
 * the old one in one transaction, or change nothing.
 *   201/200 → the rescheduled appointment (same shape as the list row)
 *   409     → the new slot was taken; the appointment is untouched
 *   404     → unknown appointment, or the route is not deployed yet
 *   4xx     → e.g. rejected by the cutoff window (docforum-core#56) */
export function rescheduleAppointment(
  appointmentId: string,
  newSlotId: string,
  accessToken: string,
): Promise<PatientAppointment> {
  return apiFetch<PatientAppointment>(`/appointments/${appointmentId}/reschedule`, {
    method: 'POST',
    body: { newSlotId },
    accessToken,
  });
}

/** ASSUMED (docforum-core#56 — cancellation policy). The policy is per
 * appointment, so the cutoff and slot-release values the dialog quotes are the
 * ones the backend will enforce, not a hard-coded constant here. */
export function getCancellationPolicy(
  appointmentId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<CancellationPolicy> {
  return apiFetch<CancellationPolicy>(`/appointments/${appointmentId}/cancellation-policy`, {
    accessToken,
    signal,
  });
}

/** ASSUMED (docforum-core#56). Cancels the patient's own appointment.
 * Real but different at docforum-core@584634c (issue #525): core serves
 * `PATCH /appointments/:appointmentId/cancel`; tracked by #499.
 *   200/201 → the cancelled appointment, including what the backend decided
 *   409     → the appointment changed since it was loaded (`expectedUpdatedAt`)
 *   422     → the backend rejected the cancellation under its policy */
export function cancelAppointment(appointmentId: string, accessToken: string): Promise<CancelledAppointment>;
export function cancelAppointment(
  appointmentId: string,
  input: CancelAppointmentInput,
  accessToken: string,
): Promise<CancelledAppointment>;
export function cancelAppointment(
  appointmentId: string,
  inputOrToken: CancelAppointmentInput | string,
  maybeToken?: string,
): Promise<CancelledAppointment> {
  if (typeof inputOrToken === 'string') {
    return apiFetch<CancelledAppointment>(`/appointments/${appointmentId}/cancel`, {
      method: 'PATCH',
      accessToken: inputOrToken,
    });
  }
  return apiFetch<CancelledAppointment>(`/appointments/${appointmentId}/cancel`, {
    method: 'POST',
    body: inputOrToken,
    accessToken: maybeToken!,
  });
}
