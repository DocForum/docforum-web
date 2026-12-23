// Order issuance mock (issue #267) — mirrors docforum-core's REAL endpoints:
//   GET  /doctors/me (plus the assumed `specialties` rows, issue #417)
//   PUT  /doctors/me/specialties
//   GET  /facilities/eligible?type=
//   GET  /medications?q= (issue #426)
//   POST /orders/consultations
//   POST /orders/consultations/:consultationId/prescriptions
//   POST /orders/consultations/:consultationId/lab-orders
// Gated exactly like core: doctor-only, verified profile, append-only orders,
// exactly one of amountStroops / catalogItemCode, and a facility of the right
// type for the order kind.
import { HttpResponse, http } from 'msw';
import { db } from '../db';
import { MEDICATION_VOCABULARY } from '../fixtures';
import { badRequest, conflict, notFound, paramId, respond } from '../helpers';
import { useMockStore } from '../mock-store';
import { priceInForce } from '../../features/orders/facility-price';
import type {
  Consultation,
  ConsultationOutcome,
  IssuedLabOrder,
  IssuedPrescription,
  MyDoctorSpecialty,
  OrderPricingInput,
  PatientOrder,
  PaymentIntent,
  PrescriptionItemInput,
} from '../../types/models';

const OUTCOMES: ConsultationOutcome[] = ['resolved', 'referred', 'follow_up_needed'];

function now(): string {
  return new Date().toISOString();
}

function makeIntent(
  kind: 'prescription' | 'lab_order',
  orderId: string,
  patientProfileId: string,
  facilityId: string,
  amountStroops: string,
): PaymentIntent {
  const timestamp = now();
  return {
    id: `pi-${kind}-${orderId}`,
    orderType: kind,
    orderId,
    status: 'created',
    patientProfileId,
    facilityId,
    amountStroops,
    escrowId: null,
    stellarTxHash: null,
    sorobanContractId: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

type PricingCheck =
  | { ok: true; amountStroops: string }
  | { ok: false; response: Response };

function resolveAmount(pricing: OrderPricingInput, facilityId: string): PricingCheck {
  const hasManual = pricing.amountStroops !== undefined;
  const hasCatalog = pricing.catalogItemCode !== undefined;
  if (hasManual === hasCatalog) {
    return {
      ok: false,
      response: badRequest(
        'Provide exactly one of amountStroops (manual price) or catalogItemCode (facility price list).',
      ),
    };
  }
  if (hasCatalog) {
    const code = String(pricing.catalogItemCode);
    // The facility's own published list, in the asset orders are paid in.
    const price = priceInForce(
      db.facilityPrices.filter((row) => row.facilityId === facilityId && row.asset === 'XLM'),
      code,
    );
    if (price?.amountStroops === '0') {
      return {
        ok: false,
        response: HttpResponse.json(
          { code: 'ITEM_RETIRED', message: `This facility no longer offers '${code}'.` },
          { status: 422 },
        ),
      };
    }
    if (!price) {
      return {
        ok: false,
        response: HttpResponse.json(
          { code: 'PRICE_ON_REQUEST', message: `No published price for ${code}.` },
          { status: 422 },
        ),
      };
    }
    return { ok: true, amountStroops: price.amountStroops };
  }
  const amount = String(pricing.amountStroops);
  if (!/^[1-9][0-9]*$/.test(amount)) {
    return {
      ok: false,
      response: badRequest('amountStroops must be a positive integer string.'),
    };
  }
  return { ok: true, amountStroops: amount };
}

function requireVerifiedDoctor() {
  if (!db.doctorProfile || db.doctorProfile.verificationStatus !== 'verified') {
    return forbidden('A verified doctor profile is required to issue orders.');
  }
  return null;
}

function facilityForOrder(facilityProfileId: string, type: 'pharmacy' | 'lab') {
  const facility = db.facilities.find((candidate) => candidate.id === facilityProfileId);
  if (!facility) return notFound('facility');
  if (facility.type !== type) {
    return badRequest(`The selected facility must be a ${type === 'lab' ? 'lab' : 'pharmacy'} facility.`);
  }
  return null;
}

const nonEmpty = (value: unknown, max: number) =>
  typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;

/** 403 helper — docforum-core's gate responses carry a `message` too. */
function forbidden(message: string) {
  return HttpResponse.json({ message }, { status: 403 });
}

function medicationName(id: string | undefined): string | undefined {
  return MEDICATION_VOCABULARY.find((medication) => medication.id === id)?.displayName;
}

export const consultationOrderHandlers = [
  // A regular expression, because `*/medications` would also match a patient's
  // own `/patients/:id/…/medications` routes.
  http.get(
    /^https?:\/\/[^/]+\/medications$/,
    respond('json', ({ request }) => {
      const q = (new URL(request.url).searchParams.get('q') ?? '').trim().toLowerCase();
      if (q.length < 2) {
        return badRequest('q must be at least 2 characters.', 'MEDICATION_QUERY_TOO_SHORT');
      }
      if (q.length > 100) return badRequest('q must be at most 100 characters.', 'VALIDATION_FAILED');
      if (useMockStore.getState().scenario === 'empty') return { medications: [] };
      return {
        medications: MEDICATION_VOCABULARY.filter((medication) =>
          medication.genericName.toLowerCase().includes(q),
        ),
      };
    }),
  ),

  http.get(
    '*/doctors/me',
    respond('nullable', () => db.doctorProfile ?? notFound('doctor profile')),
  ),

  // Replaces the whole set, like core: kept assignments keep their review
  // status, new ones start pending, and a retired specialty can only be kept.
  http.put(
    '*/doctors/me/specialties',
    respond('json', async ({ request }) => {
      const profile = db.doctorProfile;
      if (!profile) return notFound('doctor profile');
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const { specialtyIds, ...unknown } = body;
      if (
        Object.keys(unknown).length > 0 ||
        !Array.isArray(specialtyIds) ||
        specialtyIds.length > 30 ||
        specialtyIds.some((id) => typeof id !== 'string')
      ) {
        return badRequest('specialtyIds must be a list of at most 30 ids.', 'VALIDATION_FAILED');
      }

      const current = profile.specialties ?? [];
      const next: MyDoctorSpecialty[] = [];
      for (const id of new Set<string>(specialtyIds)) {
        const kept = current.find((row) => row.specialty.id === id);
        const specialty = db.specialties.find((row) => row.id === id);
        if (kept) {
          next.push(kept);
        } else if (!specialty) {
          return badRequest('One or more specialty ids are unknown.', 'UNKNOWN_SPECIALTIES');
        } else if (specialty.isRetired) {
          return badRequest(`Cannot assign retired specialty: ${specialty.name}.`, 'RETIRED_SPECIALTY');
        } else {
          next.push({
            specialty: { ...specialty, isRetired: false },
            verificationStatus: 'pending',
            rejectionReason: null,
            reviewDate: null,
          });
        }
      }
      next.sort((a, b) => a.specialty.name.localeCompare(b.specialty.name));
      profile.specialties = next;
      return { specialties: next.map((row) => row.specialty) };
    }),
  ),

  http.post(
    '*/orders/consultations',
    respond('json', async ({ request }) => {
      const body = (await request.json().catch(() => ({}))) as {
        appointmentId?: string;
        outcome?: ConsultationOutcome;
        notes?: string | null;
      };

      if (!body.appointmentId) return badRequest('appointmentId is required.');
      const appointment = db.appointments.find((row) => row.id === body.appointmentId);
      if (!appointment) return notFound('appointment');
      if (db.consultations.some((row) => row.appointmentId === body.appointmentId)) {
        return conflict('this appointment already has a consultation');
      }
      if (body.outcome !== undefined && body.outcome !== null && !OUTCOMES.includes(body.outcome)) {
        return badRequest('unknown consultation outcome');
      }
      if (body.notes != null && String(body.notes).length > 20000) {
        return badRequest('notes are limited to 20000 characters');
      }

      const timestamp = now();
      const consultation: Consultation = {
        id: `con-mock-${db.consultations.length + 1}-${Date.now()}`,
        appointmentId: body.appointmentId,
        outcome: body.outcome ?? null,
        notes: body.notes ?? null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      db.consultations.push(consultation);
      return HttpResponse.json(consultation, { status: 201 });
    }),
  ),

  http.post(
    '*/orders/consultations/:consultationId/prescriptions',
    respond('json', async ({ params, request }) => {
      const blocked = requireVerifiedDoctor();
      if (blocked) return blocked;

      const consultationId = paramId(params, 'consultationId');
      const consultation = db.consultations.find((row) => row.id === consultationId);
      if (!consultation) return notFound('consultation');

      const body = (await request.json().catch(() => ({}))) as {
        facilityProfileId?: string;
        items?: PrescriptionItemInput[];
        amountStroops?: string;
        catalogItemCode?: string;
      };

      if (!body.facilityProfileId) return badRequest('facilityProfileId is required.');
      const facilityProblem = facilityForOrder(body.facilityProfileId, 'pharmacy');
      if (facilityProblem) return facilityProblem;

      if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 100) {
        return badRequest('items must contain between 1 and 100 medications.');
      }
      for (const item of body.items) {
        if (
          (item.medicationId === undefined && !nonEmpty(item.drugName, 200)) ||
          !nonEmpty(item.dosage, 200) ||
          !nonEmpty(item.frequency, 200) ||
          !nonEmpty(item.duration, 200)
        ) {
          return badRequest(
            'every item needs a medicationId or drugName, a dosage, a frequency and a duration.',
          );
        }
        if (item.medicationId !== undefined && !medicationName(item.medicationId)) {
          return badRequest(`Unknown medicationId(s): ${item.medicationId}.`, 'UNKNOWN_MEDICATION');
        }
      }

      const amount = resolveAmount(body, body.facilityProfileId);
      if (!amount.ok) return amount.response;

      const appointment = db.appointments.find((row) => row.id === consultation.appointmentId);
      const id = `rx-mock-${db.prescriptions.length + 1}-${Date.now()}`;
      const prescription: IssuedPrescription = {
        id,
        consultationId,
        patientProfileId: appointment?.patientProfileId ?? 'prf-patient-demo',
        prescribingDoctorId: db.doctorProfile!.id,
        facilityProfileId: body.facilityProfileId,
        amountStroops: amount.amountStroops,
        status: 'issued',
        supersedesPrescriptionId: null,
        createdAt: now(),
        items: body.items.map((item, index) => ({
          id: `rxi-${index + 1}-${id}`,
          prescriptionId: id,
          // The vocabulary's name is snapshotted; free text is flagged.
          drugName: medicationName(item.medicationId) ?? item.drugName!,
          medicationId: item.medicationId ?? null,
          flaggedForPharmacistReview: item.medicationId === undefined,
          dosage: item.dosage,
          frequency: item.frequency,
          duration: item.duration,
        })),
        paymentIntent: makeIntent(
          'prescription',
          id,
          appointment?.patientProfileId ?? 'prf-patient-demo',
          body.facilityProfileId,
          amount.amountStroops,
        ),
      };
      db.prescriptions.push(prescription);
      db.paymentIntents.push(prescription.paymentIntent);
      // Make the issued order visible to the patient's orders list (issue #489)
      // using the existing assumed `GET /orders/mine` shape.
      const patientOrder: PatientOrder = {
        id,
        patientProfileId: prescription.patientProfileId,
        orderType: 'prescription',
        version: 1,
        supersedesId: null,
        status: 'active',
        issuedAt: prescription.createdAt,
        issuedByDoctorName: db.doctorProfile!.fullName,
        requiresFacilitySelection: true,
        selectedFacility: null,
        medicationOrTest: prescription.items.map((item) => item.drugName).join(', '),
        fulfillmentStatus: 'unfulfilled',
        items: prescription.items.map((item, index) => ({
          id: `ito-${index + 1}-${id}`,
          orderId: id,
          name: item.drugName,
          instructions: `${item.dosage}, ${item.frequency}, ${item.duration}`,
          quantityPrescribed: 1,
          quantityDispensed: 0,
          quantityOutstanding: 1,
          unit: 'item',
          status: 'pending',
          canDispense: true,
        })),
        medication: prescription.items.map((item) => item.drugName).join(', '),
        catalogItemCode: body.catalogItemCode ?? null,
        dose: prescription.items
          .map((item) => `${item.drugName}: ${item.dosage}, ${item.frequency}, for ${item.duration}`)
          .join('; '),
        quantity: null,
        instructions: null,
      };
      db.patientOrders.push(patientOrder);
      return HttpResponse.json(prescription, { status: 201 });
    }),
  ),

  http.post(
    '*/orders/consultations/:consultationId/lab-orders',
    respond('json', async ({ params, request }) => {
      const blocked = requireVerifiedDoctor();
      if (blocked) return blocked;

      const consultationId = paramId(params, 'consultationId');
      const consultation = db.consultations.find((row) => row.id === consultationId);
      if (!consultation) return notFound('consultation');

      const body = (await request.json().catch(() => ({}))) as {
        facilityProfileId?: string;
        testType?: string;
        urgency?: 'routine' | 'urgent';
        notes?: string;
        amountStroops?: string;
        catalogItemCode?: string;
      };

      if (!body.facilityProfileId) return badRequest('facilityProfileId is required.');
      const facilityProblem = facilityForOrder(body.facilityProfileId, 'lab');
      if (facilityProblem) return facilityProblem;

      if (!nonEmpty(body.testType, 200)) return badRequest('testType is required.');
      if (body.urgency && !['routine', 'urgent'].includes(body.urgency)) {
        return badRequest('urgency must be routine or urgent.');
      }
      if (body.notes != null && String(body.notes).length > 20000) {
        return badRequest('notes are limited to 20000 characters.');
      }

      const amount = resolveAmount(body, body.facilityProfileId);
      if (!amount.ok) return amount.response;

      const appointment = db.appointments.find((row) => row.id === consultation.appointmentId);
      const id = `lab-mock-${db.labOrders.length + 1}-${Date.now()}`;
      const labOrder: IssuedLabOrder = {
        id,
        consultationId,
        patientProfileId: appointment?.patientProfileId ?? 'prf-patient-demo',
        orderingDoctorId: db.doctorProfile!.id,
        facilityProfileId: body.facilityProfileId,
        amountStroops: amount.amountStroops,
        testType: body.testType!.trim(),
        urgency: body.urgency ?? 'routine',
        notes: body.notes ?? null,
        status: 'issued',
        supersedesLabOrderId: null,
        createdAt: now(),
        expiresAt: null,
        paymentIntent: makeIntent(
          'lab_order',
          id,
          appointment?.patientProfileId ?? 'prf-patient-demo',
          body.facilityProfileId,
          amount.amountStroops,
        ),
      };
      db.labOrders.push(labOrder);
      db.paymentIntents.push(labOrder.paymentIntent);
      // Mirror the lab order into the patient's orders list (issue #489).
      const patientOrder: PatientOrder = {
        id,
        patientProfileId: labOrder.patientProfileId,
        orderType: 'lab_order',
        version: 1,
        supersedesId: null,
        status: 'active',
        issuedAt: labOrder.createdAt,
        issuedByDoctorName: db.doctorProfile!.fullName,
        requiresFacilitySelection: true,
        selectedFacility: null,
        medicationOrTest: labOrder.testType,
        fulfillmentStatus: 'unfulfilled',
        items: [
          {
            id: `ito-1-${id}`,
            orderId: id,
            name: labOrder.testType,
            quantityPrescribed: 1,
            quantityDispensed: 0,
            quantityOutstanding: 1,
            unit: 'test',
            status: 'pending',
            canDispense: true,
          },
        ],
        testName: labOrder.testType,
        fastingRequired: false,
        instructions: labOrder.notes,
        catalogItemCode: body.catalogItemCode ?? null,
      };
      db.patientOrders.push(patientOrder);
      return HttpResponse.json(labOrder, { status: 201 });
    }),
  ),
];
