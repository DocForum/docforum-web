import type { Schemas } from '@docforum/api-client';
import { api, apiFetch } from './api-client';
import type { Appointment, DoctorAppointment, DoctorAppointmentsQuery } from '../types/models';

export function listTodayAppointments(accessToken: string, signal?: AbortSignal): Promise<Schemas['Appointment'][]> {
  return api.queue.listTodayAppointments({ accessToken, signal });
}

/**
 * Real: `GET /appointments/doctor`. The doctor's appointments between two
 * calendar days, both inclusive and read in the doctor's profile time zone.
 * Sorted by start time; `400 DATE_RANGE_TOO_LARGE` beyond 31 days.
 */
export function listDoctorAppointments(
  query: DoctorAppointmentsQuery,
  accessToken: string,
  signal?: AbortSignal,
): Promise<DoctorAppointment[]> {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  if (query.status) params.set('status', query.status);
  return apiFetch<DoctorAppointment[]>(`/appointments/doctor?${params}`, { accessToken, signal });
}

export function listQueue(accessToken: string, signal?: AbortSignal): Promise<Schemas['QueueEntry'][]> {
  return api.queue.list({ accessToken, signal });
}

export function startVisit(appointmentId: string, accessToken: string): Promise<Schemas['Appointment']> {
  return api.queue.startVisit(appointmentId, { accessToken });
}

export function completeVisit(appointmentId: string, accessToken: string): Promise<Schemas['Appointment']> {
  return api.queue.completeVisit(appointmentId, { accessToken });
}

/** A doctor-settable outcome for a scheduled appointment. */
export type AppointmentStatusUpdate = 'completed' | 'cancelled' | 'no_show';

/**
 * `PATCH /appointments/:appointmentId/status` — the only way the doctor can
 * record a no-show or cancel a visit. docforum-core cascades to a linked
 * referral (back to pending, or expired after repeated no-shows). The typed
 * client has no method for it yet, so it goes through the shared client.
 */
export function updateAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatusUpdate,
  accessToken: string,
): Promise<Appointment> {
  return apiFetch<Appointment>(`/appointments/${appointmentId}/status`, {
    method: 'PATCH',
    body: { status },
    accessToken,
  });
}

export function getRunningDelay(accessToken: string, signal?: AbortSignal): Promise<Schemas['RunningDelay']> {
  return api.queue.getRunningDelay({ accessToken, signal });
}

export function updateRunningDelay(
  input: Schemas['UpdateRunningDelayInput'],
  accessToken: string,
): Promise<Schemas['RunningDelay']> {
  return api.queue.updateRunningDelay(input, { accessToken });
}
