// Consultation note sign-off and addenda endpoints.
import { http, HttpResponse } from 'msw';
import { db } from '../db';
import type { SentReferral } from '../../types/models';
import { badRequest, conflict, notFound, paramId, respond } from '../helpers';
import { PATIENT_PROFILE_ID } from '../fixtures';
import { GUARDIANSHIP_INACTIVE } from '../../services/error-catalogue';
import type {
  ConsultationAddendum,
  ConsultationIssuedOrder,
  ConsultationOrderInput,
  ConsultationOutcome,
  ConsultationRecord,
  ConsultationReferral,
  RecordConsultationInput,
} from '../../types/models';

export const consultationHandlers = [
  // The doctor's own past consultations (issue #419): newest first, keyset
  // paging. The mock cursor is the id of the last row served.
  http.get(
    '*/consultations/doctor',
    respond('json', ({ request }) => {
      const query = new URL(request.url).searchParams;
      const limit = Number(query.get('limit') ?? 20);
      if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        return badRequest('limit must be between 1 and 50.', 'VALIDATION_FAILED');
      }
      const rows = [...db.doctorConsultations].sort((a, b) => b.date.localeCompare(a.date));
      const cursor = query.get('cursor');
      const last = cursor ? rows.findIndex((row) => row.id === cursor) : -1;
      if (cursor && last === -1) return badRequest('Invalid cursor.', 'INVALID_CURSOR');
      const items = rows.slice(last + 1, last + 1 + limit);
      const more = last + 1 + limit < rows.length;
      return { items, nextCursor: more ? items[items.length - 1].id : null };
    }),
  ),

  // The patient's own referrals (issue #4) and one referral with its outcome
  // (issue #527, core#307). Seeded rows belong to the demo patient; asking
  // for another profile's referral is a 404, as it is not this caller's.
  http.get(
    '*/patients/me/referrals',
    respond('json', () => ({ items: db.patientReferrals })),
  ),
  // The received-referral inbox (issue #41) has no seeded rows, but the
  // Sent/Received tabs expose it in mock mode — answer with an empty cursor
  // page instead of letting the request fall through to the dev server.
  http.get(
    '*/doctors/me/referrals',
    respond('json', () => ({ items: [], nextCursor: null })),
  ),

  // Referrals the calling doctor created (issue #265). Core returns a flat
  // array, newest first; mock rows carry the assumed target-name expansions.
  http.get(
    '*/referrals/created',
    respond('list', () =>
      [...db.sentReferrals].sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
      ) satisfies SentReferral[],
    ),
  ),

  http.get(
    '*/consultation-notes/:appointmentId',
    respond('json', ({ params }) => {
      const note = db.consultationNotes.find(
        (n) => n.appointmentId === paramId(params, 'appointmentId'),
      );
      if (!note) return notFound('consultation note');
      return note;
    }),
  ),

  http.post(
    '*/consultation-notes/:id/sign-off',
    respond('json', ({ params }) => {
      const note = db.consultationNotes.find((n) => n.id === paramId(params));
      if (!note) return notFound('consultation note');
      if (note.signedAt) return conflict('note is already signed off and immutable');
      note.signedAt = new Date().toISOString();
      note.signedBy = 'Dr. Demo Doctor (fake)';
      note.autoSignOffAt = null;
      return note;
    }),
  ),

  http.post(
    '*/consultation-notes/:id/addenda',
    respond('json', async ({ params, request }) => {
      const note = db.consultationNotes.find((n) => n.id === paramId(params));
      if (!note) return notFound('consultation note');
      const body = (await request.json().catch(() => ({}))) as { content?: string };
      if (!body.content) return conflict('addendum content is required');
      const addendum: ConsultationAddendum = {
        id: `cad-mock-${db.consultationNotes.length + 1}-${Date.now()}`,
        noteId: note.id,
        content: body.content,
        createdAt: new Date().toISOString(),
      };
      note.addenda = [...note.addenda, addendum];
      return addendum;
    }),
  ),

  http.post(
    '*/appointments/:appointmentId/consultation',
    respond('json', async ({ params, request }) => {
      const appointmentId = paramId(params, 'appointmentId');
      if (!db.appointments.some((a) => a.id === appointmentId)) {
        return notFound('appointment');
      }
      const body = (await request.json().catch(() => ({}))) as Partial<RecordConsultationInput>;
      const outcomes: ConsultationOutcome[] = ['resolved', 'referred', 'follow_up_needed'];
      if (!body.notes?.trim()) return conflict('consultation notes are required');
      if (!body.outcome || !outcomes.includes(body.outcome)) {
        return conflict('a valid consultation outcome is required');
      }
      if (body.outcome === 'follow_up_needed') {
        const days = body.followUpAfterDays;
        if (typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > 90) {
          return conflict('follow-up days must be between 1 and 90');
        }
      }
      const record: ConsultationRecord = {
        id: `cons-mock-${db.consultationRecords.length + 1}-${Date.now()}`,
        appointmentId,
        notes: body.notes.trim(),
        outcome: body.outcome,
        followUpAfterDays:
          body.outcome === 'follow_up_needed' ? body.followUpAfterDays ?? null : null,
        recordedAt: new Date().toISOString(),
      };
      db.consultationRecords.push(record);
      return record;
    }),
  ),

  http.post(
    '*/consultations/:id/referrals',
    respond('json', async ({ params, request }) => {
      // The panel closes visits through POST /orders/consultations (#267), but
      // keep the older record fixture working for direct API tests too.
      const consultation =
        db.consultations.find((c) => c.id === paramId(params)) ??
        db.consultationRecords.find((c) => c.id === paramId(params));
      if (!consultation) return notFound('consultation');
      const body = (await request.json().catch(() => ({}))) as {
        targets?: Array<{
          targetSpecialtyId?: string;
          targetDoctorId?: string;
          snapshotNotes?: string;
        }>;
      };
      if (!body.targets?.length) return conflict('at least one referral target is required');
      if (body.targets.some((target) => !target.targetSpecialtyId && !target.targetDoctorId)) {
        return conflict('each referral target requires a specialty or doctor');
      }
      const targetKeys = body.targets.map((target) =>
        target.targetDoctorId
          ? `doctor:${target.targetDoctorId}`
          : `specialty:${target.targetSpecialtyId ?? ''}`,
      );
      if (new Set(targetKeys).size !== targetKeys.length) {
        return HttpResponse.json({ message: 'Duplicate referral target', code: 'REFERRAL_DUPLICATE_TARGET' }, { status: 400 });
      }
      const specialtyById = new Map(
        db.specialties.map((specialty) => [specialty.id, specialty] as const),
      );
      const referrals = body.targets.map((target, index) => {
        const specialty = target.targetSpecialtyId ? specialtyById.get(target.targetSpecialtyId) : null;
        const doctor = target.targetDoctorId
          ? db.doctors.find((candidate) => candidate.id === target.targetDoctorId)
          : undefined;
        const referral: ConsultationReferral = {
          id: `cref-mock-${db.consultationReferrals.length + index + 1}-${Date.now()}`,
          consultationId: consultation.id,
          targetSpecialty: specialty?.name ?? 'Selected doctor',
          targetSpecialtyId: target.targetSpecialtyId,
          targetDoctorId: doctor?.id ?? target.targetDoctorId ?? null,
          reason: target.snapshotNotes?.trim() ?? '',
          status: 'pending',
          createdAt: new Date().toISOString(),
        };
        db.consultationReferrals.push(referral);
        return referral;
      });
      return referrals;
    }),
  ),

  http.post(
    '*/consultations/:id/orders',
    respond('json', async ({ params, request }) => {
      const consultation = db.consultationRecords.find((c) => c.id === paramId(params));
      if (!consultation) return notFound('consultation');
      const body = (await request.json().catch(() => ({}))) as {
        orderType?: ConsultationOrderInput['orderType'];
        medication?: string;
        dose?: string;
        testName?: string;
        instructions?: string | null;
      };
      let medicationOrTest: string;
      if (body.orderType === 'prescription') {
        if (!body.medication?.trim()) return conflict('medication is required');
        if (!body.dose?.trim()) return conflict('dose is required');
        medicationOrTest = body.medication.trim();
      } else if (body.orderType === 'lab_order') {
        if (!body.testName?.trim()) return conflict('test name is required');
        medicationOrTest = body.testName.trim();
      } else {
        return conflict('order type must be prescription or lab_order');
      }
      const order: ConsultationIssuedOrder = {
        id: `cord-mock-${db.consultationOrders.length + 1}-${Date.now()}`,
        consultationId: consultation.id,
        orderType: body.orderType,
        medicationOrTest,
        instructions: body.instructions?.trim() || null,
        issuedAt: new Date().toISOString(),
      };
      db.consultationOrders.push(order);
      return order;
    }),
  ),
  // Registered after `*/referrals/created`, so that literal path still wins.
  http.get(
    '*/referrals/:referralId',
    respond('json', ({ params, request }) => {
      const profileId = new URL(request.url).searchParams.get('patientProfileId');
      if (profileId && profileId !== PATIENT_PROFILE_ID) {
        const dependent = db.dependents.find((d) => d.id === profileId);
        // A claimed account is no longer the guardian's to act for.
        if (dependent?.handoverStatus === 'claimed') {
          return HttpResponse.json(
            { message: 'Mock API: guardianship inactive', code: GUARDIANSHIP_INACTIVE },
            { status: 403 },
          );
        }
        return notFound('referral');
      }
      const referral = db.patientReferrals.find((item) => item.id === paramId(params, 'referralId'));
      return referral ?? notFound('referral');
    }),
  ),
];
