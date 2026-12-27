import type { ReferralStatus } from './stuck-referrals';

// --- Phase W3 — Doctor core flow (assumed, docforum-core issues #61/#129 not
// landed yet) ---------------------------------------------------------------
// These shapes mirror the smallest contract needed to build the doctor's
// today view, live queue, inbox, and consultation sign-off. Reconcile once
// docforum-core defines them; record any deviation in
// ARCHITECTURE_ESSENTIALS.md "Known assumptions".

export type AppointmentStatus =
  | 'scheduled'
  | 'checked_in'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_show';

// The referral an appointment came from, when it came from one. The doctor
// needs this to explain what a no-show or cancellation does to the referral.
// Assumed shape — see docs.d/264-appointment-status.md.
export interface AppointmentReferral {
  id: string;
  targetSpecialtyName: string;
  /** No-shows already recorded on this referral before this appointment. */
  priorNoShows: number;
}

export interface Appointment {
  id: string;
  doctorProfileId: string;
  patientProfileId: string;
  patientName: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  reason?: string | null;
  checkInAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  referral?: AppointmentReferral | null;
}

// --- REAL contracts: the doctor's own lists (issues #418, #419) -------------

/** Statuses `GET /appointments/doctor` stores; the live queue's
 * `checked_in`/`in_progress` are not among them. */
export type DoctorAppointmentStatus =
  | 'scheduled'
  | 'completed'
  | 'cancelled'
  | 'late_cancelled'
  | 'no_show';

/** One row of `GET /appointments/doctor`. Carries no clinical details. */
export interface DoctorAppointment {
  id: string;
  status: DoctorAppointmentStatus;
  origin: 'direct_booking' | 'referral' | 'follow_up';
  patient: { id: string; fullName: string };
  /** `null` once a cancellation has released the slot; such rows are matched
   * to the requested range by `updatedAt`. */
  slot: { id: string; startTime: string; endTime: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorAppointmentsQuery {
  /** First day, `YYYY-MM-DD` in the doctor's profile time zone. */
  from: string;
  /** Last day, inclusive. Core refuses a range over 31 days. */
  to: string;
  status?: DoctorAppointmentStatus;
}

/** One row of `GET /consultations/doctor`, newest first. */
export interface DoctorConsultationSummary {
  id: string;
  appointmentId: string;
  /** When the visit took place (ISO instant). */
  date: string;
  /** Core sends "Deleted patient" once the account was anonymised. */
  patientName: string;
  outcome: ConsultationOutcome | null;
  createdAt: string;
}

export interface DoctorConsultationPage {
  items: DoctorConsultationSummary[];
  nextCursor: string | null;
}

export interface IntakeForm {
  id: string;
  appointmentId: string;
  patientProfileId: string;
  submittedAt: string;
  chiefComplaint: string;
  symptomDuration?: string | null;
  severity?: number | null;
  currentMedications: string[];
  allergies: string[];
  notes?: string | null;
}

export interface QueueEntry {
  appointmentId: string;
  patientProfileId: string;
  fullName: string;
  checkedInAt: string;
  queuePosition: number;
  status: 'checked_in' | 'in_progress' | 'completed';
}

export interface RunningDelay {
  computedDelayMin: number;
  manualOverrideMin: number | null;
  effectiveDelayMin: number;
}

export interface UpdateRunningDelayInput {
  manualOverrideMin: number | null;
}

export interface DoctorMessageThread {
  id: string;
  patientProfileId: string;
  patientName: string;
  lastMessageAt: string;
  unreadCount: number;
  lastPreview?: string | null;
  waitingMinutes?: number | null;
  closingSoon?: boolean;
}

export type ThreadFilter = 'all' | 'unread' | 'closing_soon';

export interface ConsultationNote {
  id: string;
  appointmentId: string;
  content: string;
  signedAt?: string | null;
  signedBy?: string | null;
  autoSignOffAt?: string | null;
  addenda: ConsultationAddendum[];
}

/** Patient-facing summary from `GET /consultations/mine`. */
export interface PatientConsultationSummary {
  id: string;
  appointmentId: string;
  outcome: ConsultationOutcome | null;
  createdAt: string;
}

/** Patient-facing detail from `GET /consultations/:id`. */
export interface PatientConsultation {
  id: string;
  appointmentId: string;
  outcome: ConsultationOutcome | null;
  notes: string | null;
  signedAt: string | null;
  signedBy?: string | null;
  addenda: ConsultationAddendum[];
  createdAt: string;
}

export interface ConsultationAddendum {
  id: string;
  noteId: string;
  content: string;
  createdAt: string;
}

export interface AddAddendumInput {
  content: string;
}

export type ConsultationOutcome = 'resolved' | 'referred' | 'follow_up_needed';

export interface ConsultationRecord {
  id: string;
  appointmentId: string;
  notes: string;
  outcome: ConsultationOutcome;
  followUpAfterDays?: number | null;
  recordedAt: string;
}

export interface RecordConsultationInput {
  notes: string;
  outcome: ConsultationOutcome;
  followUpAfterDays?: number | null;
}

export interface ConsultationReferral {
  id: string;
  consultationId: string;
  targetSpecialty: string;
  targetSpecialtyId?: string;
  targetDoctorId?: string | null;
  reason: string;
  status: ReferralStatus;
  createdAt: string;
}

export interface CreateConsultationReferralInput {
  targets: {
    targetDoctorId?: string;
    targetSpecialtyId?: string;
    snapshotNotes: string;
  }[];
}

export interface ConsultationPrescriptionInput {
  orderType: 'prescription';
  medication: string;
  dose: string;
  instructions?: string | null;
}

export interface ConsultationLabOrderInput {
  orderType: 'lab_order';
  testName: string;
  instructions?: string | null;
}

export type ConsultationOrderInput = ConsultationPrescriptionInput | ConsultationLabOrderInput;

export interface ConsultationIssuedOrder {
  id: string;
  consultationId: string;
  orderType: ConsultationOrderInput['orderType'];
  medicationOrTest: string;
  instructions?: string | null;
  issuedAt: string;
}
