// Patient appointment endpoints for the mock API: the patient's own list
// (`GET /appointments/mine`), the cancellation policy and the cancel write
// (issue #15). Shapes are the assumed ones documented in
// ARCHITECTURE_ESSENTIALS.md "Known assumptions — appointment cancellation".
import { http } from 'msw';
import { db } from '../db';
import { badRequest, conflict, notFound, paramId, respond } from '../helpers';
import { openSlots } from './follow-ups';
import { PATIENT_PROFILE_ID } from '../fixtures';
import type {
  AppointmentQueue,
  AvailabilitySlot,
  BookedAppointment,
  CancellationPolicy,
  CancellationReason,
  IntakeRecord,
  IntakeSeverity,
  IntakeSummary,
  PatientAppointment,
  SymptomInput,
} from '../../types/models';

const CHECK_IN_WINDOW_MS = 30 * 60_000;
const mockQueueState: Record<string, AppointmentQueue> = {};

function defaultQueueFor(appointment: PatientAppointment): AppointmentQueue {
  const existing = mockQueueState[appointment.id];
  if (existing) return existing;
  return {
    position: appointment.status === 'checked_in' ? 2 : null,
    estimatedWaitMinutes: appointment.status === 'checked_in' ? 10 : null,
    checkedInAt: appointment.status === 'checked_in' ? new Date().toISOString() : null,
    startedAt: appointment.status === 'in_progress' ? new Date().toISOString() : null,
  };
}

const REASONS: CancellationReason[] = [
  'schedule_conflict',
  'feeling_better',
  'transport',
  'found_other_care',
  'other',
];

const DEFAULT_POLICY: CancellationPolicy = {
  lateCancellationCutoffMinutes: 120,
  releaseSlotBeforeCutoff: true,
  releaseSlotAfterCutoff: true,
  recordLateCancellation: true,
  referralHandling: 'returns_to_referral_queue',
};

const SEVERITIES: IntakeSeverity[] = ['mild', 'moderate', 'severe'];

/** The mock slot for a booking id: every seeded doctor gets the same three
 * relative open times, with the doctor id inside the slot id. */
function findOpenSlot(slotId: string): AvailabilitySlot | null {
  const doctorIds = [...new Set([...db.doctors.map((doctor) => doctor.id), ...db.patientAppointments.map((row) => row.doctorProfileId)])];
  for (const doctorId of doctorIds) {
    const match = openSlots(doctorId).find((slot) => slot.id === slotId);
    if (match) return match;
  }
  return null;
}

export const appointmentHandlers = [
  http.get('*/appointments/mine', respond('list', () => db.patientAppointments)),

  // Booking intake (`POST /intake`, real) — one structured intake record per
  // booking attempt. Kept in the mock database so the appointment created
  // next can carry its summary.
  http.post(
    '*/intake',
    respond('json', async ({ request }) => {
      const body = (await request.json().catch(() => ({}))) as {
        symptoms?: SymptomInput[];
        freeTextNotes?: string;
      };
      if (!Array.isArray(body.symptoms) || body.symptoms.length === 0) {
        return badRequest('at least one symptom is required');
      }
      for (const row of body.symptoms) {
        if (
          typeof row?.symptom !== 'string' ||
          !row.symptom.trim() ||
          typeof row.duration !== 'string' ||
          !row.duration.trim() ||
          !SEVERITIES.includes(row.severity)
        ) {
          return badRequest('every symptom needs a description, duration and severity');
        }
      }
      if (body.freeTextNotes != null && String(body.freeTextNotes).length > 20000) {
        return badRequest('notes are limited to 20000 characters');
      }
      const record: IntakeRecord = {
        id: `itk-mock-${db.intakeRecords.length + 1}-${Date.now()}`,
        patientProfileId: PATIENT_PROFILE_ID,
        symptoms: body.symptoms.map((row) => ({
          symptom: row.symptom.trim(),
          duration: row.duration.trim(),
          severity: row.severity,
        })),
        freeTextNotes: body.freeTextNotes?.trim() || null,
        createdAt: new Date().toISOString(),
      };
      db.intakeRecords.push(record);
      return record;
    }),
  ),

  // Booking write (`POST /appointments`, real): claims the open slot or
  // answers 409 when it is no longer open.
  http.post(
    '*/appointments',
    respond('json', async ({ request }) => {
      const body = (await request.json().catch(() => ({}))) as {
        availabilitySlotId?: string;
        patientProfileId?: string;
      };
      if (!body.availabilitySlotId) return badRequest('availabilitySlotId is required');
      const slot = findOpenSlot(body.availabilitySlotId);
      if (!slot) return notFound('availability slot');
      const taken = db.patientAppointments.some(
        (row) => row.availabilitySlotId === slot.id && row.status === 'scheduled',
      );
      if (taken || Date.parse(slot.startTime) <= Date.now()) {
        return conflict('this time is no longer available');
      }
      const patientProfileId = body.patientProfileId ?? PATIENT_PROFILE_ID;
      const latestIntake = [...db.intakeRecords]
        .reverse()
        .find((record) => record.patientProfileId === patientProfileId);
      const intake: IntakeSummary | null = latestIntake
        ? {
            id: latestIntake.id,
            createdAt: latestIntake.createdAt,
            symptoms: latestIntake.symptoms.map(
              (row) => `${row.symptom} · ${row.duration} · ${row.severity}`,
            ),
            freeTextNotes: latestIntake.freeTextNotes,
          }
        : null;
      const timestamp = new Date().toISOString();
      const created: PatientAppointment = {
        id: `apt-mock-${db.patientAppointments.length + 1}-${Date.now()}`,
        patientProfileId,
        doctorProfileId: slot.doctorProfileId,
        availabilitySlotId: slot.id,
        status: 'scheduled',
        origin: 'direct_booking',
        availabilitySlot: { ...slot, status: 'booked' },
        intake,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      db.patientAppointments.push(created);
      const booked: BookedAppointment = {
        id: created.id,
        patientProfileId: created.patientProfileId,
        doctorProfileId: created.doctorProfileId,
        availabilitySlotId: created.availabilitySlotId,
        status: 'scheduled',
        origin: 'direct_booking',
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      };
      return booked;
    }),
  ),

  // Real live visit queue (`GET /appointments/:id/queue`, issue #505).
  http.get(
    '*/appointments/:id/queue',
    respond('json', ({ params }) => {
      const id = paramId(params);
      const appointment = db.patientAppointments.find((row) => row.id === id);
      if (!appointment) return notFound('appointment');
      return defaultQueueFor(appointment);
    }),
  ),

  // Real check-in write (`POST /appointments/:id/check-in`, issue #505).
  // Allows check-in within CHECK_IN_WINDOW_MINUTES (default 30) either side
  // of the slot start; answers 409 outside it or when already checked in.
  http.post(
    '*/appointments/:id/check-in',
    respond('json', ({ params }) => {
      const id = paramId(params);
      const appointment = db.patientAppointments.find((row) => row.id === id);
      if (!appointment) return notFound('appointment');
      const current = defaultQueueFor(appointment);
      if (current.checkedInAt || appointment.status === 'checked_in') {
        return conflict('already checked in');
      }
      const startMs = Date.parse(appointment.availabilitySlot.startTime);
      const nowMs = Date.now();
      if (Number.isNaN(startMs) || Math.abs(nowMs - startMs) > CHECK_IN_WINDOW_MS) {
        return conflict('check-in window is not open');
      }
      const checkedInAt = new Date(nowMs).toISOString();
      const updatedQueue: AppointmentQueue = {
        position: 2,
        estimatedWaitMinutes: 10,
        checkedInAt,
        startedAt: null,
      };
      mockQueueState[id] = updatedQueue;
      db.patientAppointments = db.patientAppointments.map((row) =>
        row.id === id ? { ...row, status: 'checked_in', updatedAt: checkedInAt } : row,
      );
      return updatedQueue;
    }),
  ),

  // Doctor consultation/order screens read one appointment by id
  // (`GET /appointments/:id`, useAppointment). Must stay after `/mine`.
  http.get(
    '*/appointments/:id',
    respond('json', ({ params }) => {
      const appointment = db.appointments.find((row) => row.id === paramId(params));
      return appointment ?? notFound('appointment');
    }),
  ),

  http.get(
    '*/appointments/:id/cancellation-policy',
    respond('json', ({ params }) => {
      const id = paramId(params);
      const appointment = db.patientAppointments.find((row) => row.id === id);
      if (!appointment) return notFound('appointment');
      return db.cancellationPolicies[id] ?? DEFAULT_POLICY;
    }),
  ),

  // ASSUMED atomic reschedule (docforum-core#55): claim the new slot and release
  // the old one in one transaction, or leave the appointment untouched.
  http.post(
    '*/appointments/:id/reschedule',
    respond('json', async ({ params, request }) => {
      const id = paramId(params);
      const appointment = db.patientAppointments.find((row) => row.id === id);
      if (!appointment) return notFound('appointment');
      if (appointment.status !== 'scheduled') {
        return conflict('appointment is not scheduled, so it cannot be rescheduled');
      }

      const body = (await request.json().catch(() => ({}))) as { newSlotId?: string };
      if (!body.newSlotId) return badRequest('newSlotId is required');
      if (body.newSlotId === appointment.availabilitySlotId) {
        return conflict('the new slot must differ from the current slot');
      }
      const cutoffMs = 120 * 60_000;
      if (Date.now() >= Date.parse(appointment.availabilitySlot.startTime) - cutoffMs) {
        return badRequest('appointments can only be rescheduled more than 2 hours before the start time');
      }

      const newSlot = openSlots(appointment.doctorProfileId).find(
        (slot) => slot.id === body.newSlotId,
      );
      if (!newSlot) return conflict('the new slot is no longer available');

      const updatedAt = new Date().toISOString();
      const updated: PatientAppointment = {
        ...appointment,
        availabilitySlotId: newSlot.id,
        availabilitySlot: { ...newSlot, status: 'booked', updatedAt },
        updatedAt,
      };
      db.patientAppointments = db.patientAppointments.map((row) =>
        row.id === id ? updated : row,
      );
      return updated;
    }),
  ),

  http.post(
    '*/appointments/:id/cancel',
    respond('json', async ({ params, request }) => {
      const id = paramId(params);
      const appointment = db.patientAppointments.find((row) => row.id === id);
      if (!appointment) return notFound('appointment');
      if (appointment.status !== 'scheduled') {
        return conflict('appointment is not scheduled, so it cannot be cancelled');
      }

      const body = (await request.json().catch(() => ({}))) as {
        reason?: CancellationReason;
        note?: string;
        expectedUpdatedAt?: string;
      };
      if (!body.reason || !REASONS.includes(body.reason)) {
        return badRequest('a cancellation reason is required');
      }
      if (body.expectedUpdatedAt && body.expectedUpdatedAt !== appointment.updatedAt) {
        return conflict('appointment changed since it was loaded');
      }

      const policy = db.cancellationPolicies[id] ?? DEFAULT_POLICY;
      const startMs = Date.parse(appointment.availabilitySlot.startTime);
      const late = Date.now() >= startMs - policy.lateCancellationCutoffMinutes * 60_000;
      const slotReleased = late ? policy.releaseSlotAfterCutoff : policy.releaseSlotBeforeCutoff;
      const cancelledAt = new Date().toISOString();

      const updated: PatientAppointment = {
        ...appointment,
        status: 'cancelled',
        availabilitySlot: {
          ...appointment.availabilitySlot,
          status: slotReleased ? 'open' : appointment.availabilitySlot.status,
        },
        updatedAt: cancelledAt,
      };

      db.patientAppointments = db.patientAppointments.map((row) =>
        row.id === id ? updated : row,
      );

      return {
        ...updated,
        cancellation: {
          cancelledAt,
          cancellationReason: body.reason,
          note: body.note ?? null,
          late,
          slotReleased,
        },
      };
    }),
  ),
];
