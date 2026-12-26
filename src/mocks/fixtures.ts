// Seed fixtures for the mock API (issue #95). Everything here is
// DELIBERATELY FAKE: names use Placeholder/Example/Demo personas and all
// emails use the RFC 2606 reserved `example.test` domain so no fixture
// can ever be mistaken for a real person or address. Fixtures mirror the
// shapes in src/types/models.ts (which mirror docforum-core's schema) —
// see ARCHITECTURE_ESSENTIALS.md "Known assumptions" for which of those
// shapes are still assumed contracts.
import { defaultPreferencesForRole } from '../features/notifications/preferences';
import type {
  AccessLog,
  AccountInvite,
  AdminInvite,
  AdminSpecialty,
  AdminSymptom,
  AdminUser,
  Appointment,
  BackgroundJob,
  AuditEvent,
  CatalogItem,
  CareThread,
  Consultation,
  Closure,
  ConsultationAddendum,
  ConsultationIssuedOrder,
  ConsultationNote,
  ConsultationRecord,
  ConsultationReferral,
  CredentialDocument,
  DataExport,
  Dependent,
  DoctorAvailability,
  DoctorOnboardingStatus,
  MedicationSuggestion,
  MyDoctorProfile,
  PatientProfile,
  DoctorAppointment,
  DoctorConsultationSummary,
  DoctorPracticeInsights,
  DoctorSearchResult,
  FacilityApiKey,
  FacilityInvite,
  FacilityMember,
  FacilityOpeningHours,
  FacilityPerformanceInsights,
  FacilityPrice,
  FacilitySettings,
  FacilityWithDistance,
  FollowUpRequest,
  FulfillmentDispute,
  FulfillmentQueueItem,
  HealthEntry,
  FeatureFlag,
  IssuedLabOrder,
  IssuedPrescription,
  IntakeForm,
  IntakeRecord,
  CancellationPolicy,
  LabResultDetail,
  DoctorMessageThread,
  OperationsOverview,
  PatientAppointment,
  Notification,
  NotificationPreferences,
  PatientOrder,
  PaymentIntent,
  PatientOnboardingStatus,
  OutboxDeadLetters,
  QualifiedOrderFacility,
  Role,
  RunningDelay,
  ReadinessReport,
  SentReferral,
  PatientReferral,
  Specialty,
  SpecialtyClaim,
  StuckReferral,
  User,
  VerificationStatus,
  VerifyOrderResponse,
  WalletLink,
  WebhookDelivery,
  WebhookEndpoint,
} from '../types/models';
import { createAdminSeed } from './fixtures-admin';
import { createFacilityExtras } from './fixtures-facility';

// --- Personas (one per role the dev panel can switch to) --------------------

export const MOCK_ACCESS_TOKEN = 'mock-access-token';
export const MOCK_CSRF_TOKEN = 'mock-csrf-token';

export const PATIENT_USER: User = {
  id: 'usr-patient-demo',
  email: 'pat.placeholder@example.test',
  role: 'patient',
  emailVerifiedAt: '2026-01-05T09:00:00.000Z',
  createdAt: '2026-01-05T09:00:00.000Z',
  updatedAt: '2026-01-05T09:00:00.000Z',
};

export const DOCTOR_USER: User = {
  id: 'usr-doctor-demo',
  email: 'demo.doctor@example.test',
  role: 'doctor',
  emailVerifiedAt: '2026-01-06T09:00:00.000Z',
  createdAt: '2026-01-06T09:00:00.000Z',
  updatedAt: '2026-01-06T09:00:00.000Z',
};

export const FACILITY_USER: User = {
  id: 'usr-facility-demo',
  email: 'frank.facility@example.test',
  role: 'facility',
  emailVerifiedAt: '2026-01-07T09:00:00.000Z',
  createdAt: '2026-01-07T09:00:00.000Z',
  updatedAt: '2026-01-07T09:00:00.000Z',
};

export const ADMIN_USER: User = {
  id: 'usr-admin-demo',
  email: 'al.admin@example.test',
  role: 'admin',
  emailVerifiedAt: '2026-01-08T09:00:00.000Z',
  createdAt: '2026-01-08T09:00:00.000Z',
  updatedAt: '2026-01-08T09:00:00.000Z',
};

/** Fixed ids used across fixtures so profile-scoped calls line up. */
export const PATIENT_PROFILE_ID = 'prf-patient-demo';
export const DEPENDENT_PROFILE_ID = 'prf-dependent-demo';
export const DOCTOR_PROFILE_ID = 'prf-doctor-demo';
export const FACILITY_ID = 'fac-main';

/** Small fake slice of core's controlled vocabulary (`GET /medications`, #426).
 * Core's ids are UUIDs and its `displayName` is name + strength + form. */
export const MEDICATION_VOCABULARY: MedicationSuggestion[] = [
  ['Amoxicillin (fake)', '250 mg', 'capsule', 'oral'],
  ['Amoxicillin (fake)', '500 mg', 'capsule', 'oral'],
  ['Metformin (fake)', '850 mg', 'tablet', 'oral'],
  ['Paracetamol (fake)', '500 mg', 'tablet', 'oral'],
  ['Salbutamol (fake)', '100 mcg', 'inhaler', 'inhalation'],
].map(([genericName, strength, form, route], index) => ({
  id: `00000000-0000-4000-8000-00000000000${index + 1}`,
  displayName: `${genericName} ${strength} ${form}`,
  genericName,
  strength,
  form,
  route,
}));

// --- Doctor & symptom search (issues #1/#30) -------------------------------

export const SPECIALTIES: Specialty[] = [
  { id: 'spc-derm', name: 'Dermatology', slug: 'dermatology' },
  { id: 'spc-allergy', name: 'Allergy & immunology', slug: 'allergy-immunology' },
  { id: 'spc-cardio', name: 'Cardiology', slug: 'cardiology' },
  { id: 'spc-gp', name: 'General practice', slug: 'general-practice' },
  { id: 'spc-peds', name: 'Paediatrics', slug: 'paediatrics' },
  { id: 'spc-neuro', name: 'Neurology', slug: 'neurology' },
];

/** One entry of the mock's controlled symptom vocabulary (docforum-core#60). */
export interface MockSymptom {
  slug: string;
  term: string;
  specialtyIds: string[];
}

export const SYMPTOM_VOCABULARY: MockSymptom[] = [
  { slug: 'rash', term: 'Rash', specialtyIds: ['spc-derm', 'spc-allergy'] },
  { slug: 'itchy-skin', term: 'Itchy skin', specialtyIds: ['spc-derm', 'spc-allergy'] },
  { slug: 'chest-pain', term: 'Chest pain', specialtyIds: ['spc-cardio', 'spc-gp'] },
  { slug: 'palpitations', term: 'Heart palpitations', specialtyIds: ['spc-cardio'] },
  { slug: 'headache', term: 'Headache', specialtyIds: ['spc-neuro', 'spc-gp'] },
  { slug: 'sore-throat', term: 'Sore throat', specialtyIds: ['spc-gp'] },
  { slug: 'cough', term: 'Cough', specialtyIds: ['spc-gp'] },
  { slug: 'fever', term: 'Fever', specialtyIds: ['spc-gp', 'spc-peds'] },
  { slug: 'stomach-pain', term: 'Stomach pain', specialtyIds: ['spc-gp'] },
  { slug: 'ear-pain', term: 'Ear pain', specialtyIds: ['spc-peds', 'spc-gp'] },
];

const HOUR_MS = 3_600_000;

/** Relative to seed time so the mock availability filter keeps making
 * sense whenever the dev server is actually run. */
function inHours(hours: number): string {
  return new Date(Date.now() + hours * HOUR_MS).toISOString();
}

/** Relative to now, so the upcoming week always has something in it. */
function createDoctorSchedule(): DoctorAppointment[] {
  const row = (
    n: number,
    fullName: string,
    startInHours: number | null,
    status: DoctorAppointment['status'] = 'scheduled',
  ): DoctorAppointment => ({
    id: `apt-upcoming-${n}`,
    status,
    origin: n % 3 === 0 ? 'referral' : 'direct_booking',
    patient: { id: `prf-upcoming-${n}`, fullName },
    slot:
      startInHours === null
        ? null
        : {
            id: `slot-upcoming-${n}`,
            startTime: inHours(startInHours),
            endTime: inHours(startInHours + 0.5),
          },
    createdAt: inHours(-72),
    // Slot-less rows are matched by this, so it must fall inside the week.
    updatedAt: inHours(0),
  });
  return [
    row(1, 'Avery Example', 24),
    row(2, 'Blake Sample', 25),
    row(3, 'Casey Placeholder', 72),
    row(4, 'Devon Demo', null, 'cancelled'),
    row(5, 'Ellis Fiction', 24 * 9),
  ];
}

/** 25 rows, so the default page size of 20 leaves a second page. */
function createDoctorConsultations(): DoctorConsultationSummary[] {
  const names = ['Pat Placeholder', 'Sam Example', 'Deleted patient', 'Quinn Example', 'Robin Sample'];
  const outcomes = ['resolved', 'follow_up_needed', 'referred', null] as const;
  return Array.from({ length: 25 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 9, 18 - index, 9)).toISOString();
    return {
      id: `csl-demo-${index + 1}`,
      // The first two open the seeded consultation notes.
      appointmentId: `apt-demo-${index + 1}`,
      date,
      patientName: names[index % names.length],
      outcome: outcomes[index % outcomes.length],
      createdAt: date,
    };
  });
}

// --- Seed database -----------------------------------------------------------

export interface MockDb {
  dependents: Dependent[];
  healthEntries: HealthEntry[];
  dataExport: DataExport | null;
  careThreads: CareThread[];
  appointments: Appointment[];
  intakeForms: IntakeForm[];
  /** Structured intake records created through `POST /intake` during booking. */
  intakeRecords: IntakeRecord[];
  runningDelay: RunningDelay;
  messageThreads: DoctorMessageThread[];
  notifications: Notification[];
  consultationNotes: ConsultationNote[];
  consultationRecords: ConsultationRecord[];
  consultationReferrals: ConsultationReferral[];
  consultationOrders: ConsultationIssuedOrder[];
  followUps: FollowUpRequest[];
  insights: DoctorPracticeInsights;
  facilityInsights: FacilityPerformanceInsights;
  facilities: FacilityWithDistance[];
  facilitySettings: FacilitySettings[];
  catalogItems: CatalogItem[];
  facilityPrices: FacilityPrice[];
  facilityMembers: FacilityMember[];
  facilityInvites: FacilityInvite[];
  fulfillmentQueue: FulfillmentQueueItem[];
  apiKeys: FacilityApiKey[];
  webhookEndpoints: WebhookEndpoint[];
  webhookDeliveries: WebhookDelivery[];
  patientOrders: PatientOrder[];
  // Patient-side appointment rows backing `/appointments/mine`, the cancel
  // flow (issue #15) and the lab results list (issue #24).
  patientAppointments: PatientAppointment[];
  cancellationPolicies: Record<string, CancellationPolicy>;
  labResults: LabResultDetail[];
  // Admin user management (issue #70) and the operations overview (issue #68).
  adminUsers: AdminUser[];
  adminInvites: AdminInvite[];
  operationsOverview: OperationsOverview;
  // Partial-fulfilment order rows with per-item quantities (issue #54). Kept
  // separate from `patientOrders`, which is the W2 version-record shape.
  orders: PatientOrder[];
  orderFacilities: Record<string, QualifiedOrderFacility[]>;
  walletLink: WalletLink | null;
  onboarding: {
    patient: PatientOnboardingStatus;
    doctor: DoctorOnboardingStatus;
  };
  paymentIntents: PaymentIntent[];
  /** Mock email-verification state (issue #388): consumed tokens, and
   * per-email overrides of the persona's `emailVerifiedAt`. */
  emailVerification: { usedTokens: Set<string>; verifiedAt: Map<string, string | null> };
  /** Login throttle buckets the admin can clear (issue #275). */
  loginAttempts: MockLoginAttempt[];
  disputes: FulfillmentDispute[];
  consultationAddenda: ConsultationAddendum[]; // flattened, noteId-keyed lookups below
  // --- Order issuance (issue #267, real docforum-core contract) ---
  /** The doctor's dated schedule (`GET /appointments/doctor`, #418). */
  doctorSchedule: DoctorAppointment[];
  /** The doctor's past consultations (`GET /consultations/doctor`, #419). */
  doctorConsultations: DoctorConsultationSummary[];
  /** The signed-in patient's own profile (`GET`/`PATCH /patients/me`, #416). */
  patientProfile: PatientProfile;
  doctorProfile: MyDoctorProfile | null;
  consultations: Consultation[];
  prescriptions: IssuedPrescription[];
  labOrders: IssuedLabOrder[];
  specialties: Specialty[];
  doctors: DoctorSearchResult[];
  /** Rows behind the doctor's "Referrals I've sent" view (issue #265). */
  sentReferrals: SentReferral[];
  /** The demo patient's own referrals (issues #4, #527): one of each outcome. */
  patientReferrals: PatientReferral[];
  symptoms: MockSymptom[];
  verifications: MockVerification[];
  specialtyClaims: SpecialtyClaim[];
  /** Real admin catalog routes (issue #483): specialties, symptoms, mappings. */
  adminSpecialties: AdminSpecialty[];
  adminSymptoms: AdminSymptom[];
  symptomSpecialtyWeights: Record<string, Array<{ specialtyId: string; weight: number }>>;
  auditEvents: AuditEvent[];
  accessLogs: AccessLog[];
  stuckReferrals: StuckReferral[];
  doctorAvailability: DoctorAvailability[];
  readiness: ReadinessReport;
  backgroundJobs: BackgroundJob[];
  outbox: OutboxDeadLetters;
  featureFlags: FeatureFlag[];
  verifyOrders: Record<string, VerifyOrderResponse>;
  closures: Closure[];
  notificationPreferences: Record<Role, NotificationPreferences>;
}

/** A doctor's verification application (issue #64's assumed queue/detail
 * shape) — queue rows, detail profile and credential documents in one row. */
export interface MockLoginAttempt {
  email: string;
  ip: string | null;
  count: number;
  firstFailedAt: string;
  lockedUntil: string;
}

export interface MockVerification {
  doctorProfileId: string;
  userId: string;
  fullName: string;
  email: string;
  specialties: string[];
  submittedAt: string;
  createdAt: string;
  updatedAt: string;
  verificationStatus: VerificationStatus;
  isDeactivated?: boolean;
  documents: CredentialDocument[];
}

export function createSeedDb(): MockDb {
  const dependents: Dependent[] = [
    {
      id: 'dep-demo-1',
      guardianProfileId: PATIENT_PROFILE_ID,
      fullName: 'Tyke Placeholder',
      dateOfBirth: '2015-04-01',
      relationship: 'parent',
      handoverStatus: 'invited',
      claimEmail: 'tyke.placeholder@example.test',
      claimInviteExpiresAt: '2026-10-25T09:00:00.000Z',
      createdAt: '2026-02-01T10:00:00.000Z',
      updatedAt: '2026-10-10T10:00:00.000Z',
    },
    {
      id: 'dep-demo-2',
      guardianProfileId: PATIENT_PROFILE_ID,
      fullName: 'Junior Placeholder',
      dateOfBirth: '2010-07-15',
      relationship: 'guardian',
      handoverStatus: 'not_eligible',
      createdAt: '2026-03-01T10:00:00.000Z',
      updatedAt: '2026-03-01T10:00:00.000Z',
    },
  ];

  const healthEntries: HealthEntry[] = [
    {
      id: 'hev-demo-allergy-1',
      patientProfileId: PATIENT_PROFILE_ID,
      section: 'allergies',
      name: 'Peanuts (fake)',
      details: 'Demo fixture — severe reaction, carries an auto-injector (not real).',
      version: 1,
      updatedAt: '2026-05-01T10:00:00.000Z',
      createdAt: '2026-05-01T10:00:00.000Z',
    },
    {
      id: 'hev-demo-condition-1',
      patientProfileId: PATIENT_PROFILE_ID,
      section: 'conditions',
      name: 'Sample asthma (fake)',
      details: 'Demo fixture — mild, exercise-induced.',
      version: 2,
      previousValue: 'Sample asthma (fake), mild',
      updatedAt: '2026-06-01T10:00:00.000Z',
      createdAt: '2026-06-01T10:00:00.000Z',
    },
    {
      id: 'hev-demo-medication-1',
      patientProfileId: PATIENT_PROFILE_ID,
      section: 'medications',
      name: 'Demo Vitamin D 1000 IU',
      details: 'Demo fixture — once daily.',
      version: 1,
      updatedAt: '2026-07-01T10:00:00.000Z',
      createdAt: '2026-07-01T10:00:00.000Z',
    },
    // The dependent's own record (issue #295). Everything here is fake and
    // deliberately distinct from the guardian's, so a journey can prove the
    // two profiles never show each other's data.
    {
      id: 'hev-dependent-allergy-1',
      patientProfileId: DEPENDENT_PROFILE_ID,
      section: 'allergies',
      name: 'Dust mites (fake)',
      details: 'Demo dependent fixture — mild, managed (not real).',
      version: 1,
      updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: '2026-02-02T10:00:00.000Z',
    },
  ];

  // No export by default: core has no list endpoint, so the client can only
  // know an export by the id from its own 202. The mock creates one on
  // `POST /patients/me/export`.
  const dataExport: DataExport | null = null;

  const careThreads: CareThread[] = [
    {
      id: 'cth-demo-1',
      patientProfileId: PATIENT_PROFILE_ID,
      title: 'Demo cough consult (fake)',
      doctorName: 'Dr. Ficticia Example',
      specialty: 'General practice (demo)',
      startedAt: '2026-10-01T09:00:00.000Z',
      updatedAt: '2026-10-09T12:00:00.000Z',
      status: 'active',
      steps: [
        {
          id: 'st-demo-1',
          stepType: 'appointment',
          title: 'Appointment booked (demo)',
          description: 'Demo fixture appointment with Dr. Ficticia Example.',
          status: 'completed',
          timestamp: '2026-10-01T09:00:00.000Z',
          metadata: { doctorTimeZone: 'Europe/London' },
        },
        {
          id: 'st-demo-2',
          stepType: 'consultation',
          title: 'Consultation completed (demo)',
          description: 'Demo consultation notes recorded.',
          status: 'completed',
          timestamp: '2026-10-08T10:00:00.000Z',
        },
        {
          id: 'st-demo-3',
          stepType: 'order',
          title: 'Lab order placed (demo)',
          description: 'Fake full blood count sent to Demo Lab.',
          status: 'in_progress',
          timestamp: '2026-10-08T10:15:00.000Z',
        },
        {
          id: 'st-demo-4',
          stepType: 'payment',
          title: 'Escrow funded (demo)',
          description: 'Fake payment intent funded and held in escrow.',
          status: 'pending',
        },
      ],
    },
    // The dependent's own care thread — never returned for the guardian's
    // profile id (issue #295).
    {
      id: 'cth-dependent-1',
      patientProfileId: DEPENDENT_PROFILE_ID,
      title: 'Tyke check-up (fake)',
      doctorName: 'Dr. Ficticia Example',
      specialty: 'Paediatrics (demo)',
      startedAt: '2026-09-15T09:00:00.000Z',
      updatedAt: '2026-09-15T09:30:00.000Z',
      status: 'active',
      steps: [
        {
          id: 'st-dependent-1',
          stepType: 'appointment',
          title: 'Dependent check-up booked (demo)',
          description: 'Demo dependent fixture appointment.',
          status: 'completed',
          timestamp: '2026-09-15T09:00:00.000Z',
          metadata: { doctorTimeZone: 'Europe/London' },
        },
      ],
    },
    {
      id: 'cth-demo-2',
      patientProfileId: PATIENT_PROFILE_ID,
      title: 'Demo vaccination visit (fake)',
      doctorName: 'Dr. Ficticia Example',
      specialty: 'General practice (demo)',
      startedAt: '2026-08-10T09:00:00.000Z',
      updatedAt: '2026-08-10T11:00:00.000Z',
      status: 'completed',
      steps: [
        {
          id: 'st-demo-5',
          stepType: 'appointment',
          title: 'Appointment completed (demo)',
          description: 'Demo fixture vaccination visit.',
          status: 'completed',
          timestamp: '2026-08-10T11:00:00.000Z',
          metadata: { doctorTimeZone: 'Europe/London' },
        },
      ],
    },
  ];

  const appointments: Appointment[] = [
    {
      id: 'apt-demo-1',
      doctorProfileId: DOCTOR_PROFILE_ID,
      patientProfileId: PATIENT_PROFILE_ID,
      patientName: 'Pat Placeholder',
      startsAt: '2026-10-18T08:00:00.000Z',
      endsAt: '2026-10-18T08:30:00.000Z',
      status: 'completed',
      reason: 'Demo follow-up (fake)',
      checkInAt: '2026-10-18T07:55:00.000Z',
      startedAt: '2026-10-18T08:05:00.000Z',
      completedAt: '2026-10-18T08:28:00.000Z',
    },
    {
      id: 'apt-demo-2',
      doctorProfileId: DOCTOR_PROFILE_ID,
      patientProfileId: 'prf-patient-2',
      patientName: 'Sam Example',
      startsAt: '2026-10-18T09:00:00.000Z',
      endsAt: '2026-10-18T09:30:00.000Z',
      status: 'in_progress',
      reason: 'Demo chest pain assessment (fake)',
      checkInAt: '2026-10-18T08:52:00.000Z',
      startedAt: '2026-10-18T09:07:00.000Z',
      completedAt: null,
    },
    {
      id: 'apt-demo-3',
      doctorProfileId: DOCTOR_PROFILE_ID,
      patientProfileId: 'prf-patient-3',
      patientName: 'Quinn Example',
      startsAt: '2026-10-18T09:30:00.000Z',
      endsAt: '2026-10-18T10:00:00.000Z',
      status: 'checked_in',
      reason: 'Demo prescription review (fake)',
      checkInAt: '2026-10-18T09:20:00.000Z',
      startedAt: null,
      completedAt: null,
    },
    {
      id: 'apt-demo-4',
      doctorProfileId: DOCTOR_PROFILE_ID,
      patientProfileId: 'prf-patient-4',
      patientName: 'Robin Sample',
      startsAt: '2026-10-18T10:00:00.000Z',
      endsAt: '2026-10-18T10:30:00.000Z',
      status: 'scheduled',
      reason: 'Demo new concern (fake)',
      checkInAt: null,
      startedAt: null,
      completedAt: null,
      referral: {
        id: 'ref-demo-1',
        targetSpecialtyName: 'Cardiology (demo)',
        priorNoShows: 0,
      },
    },
    {
      id: 'apt-demo-5',
      doctorProfileId: DOCTOR_PROFILE_ID,
      patientProfileId: 'prf-patient-5',
      patientName: 'Morgan Testdata',
      startsAt: '2026-10-18T10:30:00.000Z',
      endsAt: '2026-10-18T11:00:00.000Z',
      status: 'no_show',
      reason: 'Demo no-show (fake)',
      checkInAt: null,
      startedAt: null,
      completedAt: null,
    },
  ];

  const followUps: FollowUpRequest[] = [
    {
      id: 'follow-up-demo-open',
      consultationId: 'cons-demo-follow-up',
      doctorProfileId: DOCTOR_PROFILE_ID,
      patientProfileId: PATIENT_PROFILE_ID,
      notesSnapshot: 'Please book a review to check how the treatment is working.',
      intakeFormId: 'itk-demo-1',
      windowStart: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      windowEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'open',
      bookedAppointmentId: null,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'follow-up-demo-expired',
      consultationId: 'cons-demo-expired',
      doctorProfileId: DOCTOR_PROFILE_ID,
      patientProfileId: PATIENT_PROFILE_ID,
      notesSnapshot: 'This follow-up window has ended.',
      intakeFormId: 'itk-demo-1',
      windowStart: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(),
      windowEnd: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'expired',
      bookedAppointmentId: null,
      createdAt: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];

  const intakeForms: IntakeForm[] = [
    {
      id: 'itk-demo-1',
      appointmentId: 'apt-demo-3',
      patientProfileId: 'prf-patient-3',
      submittedAt: '2026-10-18T09:18:00.000Z',
      chiefComplaint: 'Demo prescription review (fake)',
      symptomDuration: '2 days',
      severity: 4,
      currentMedications: ['Demo Metformin 850mg (fake)'],
      allergies: ['None recorded'],
      notes: 'Demo intake note (fake).',
    },
    {
      id: 'itk-demo-2',
      appointmentId: 'apt-demo-4',
      patientProfileId: 'prf-patient-4',
      submittedAt: '2026-10-18T09:45:00.000Z',
      chiefComplaint: 'Demo new concern (fake)',
      symptomDuration: null,
      severity: null,
      currentMedications: [],
      allergies: ['Demo penicillin allergy (fake)'],
      notes: null,
    },
  ];

  const intakeRecords: IntakeRecord[] = [];

  const runningDelay: RunningDelay = {
    computedDelayMin: 12,
    manualOverrideMin: null,
    effectiveDelayMin: 12,
  };

  const messageThreads: DoctorMessageThread[] = [
    {
      id: 'mth-demo-1',
      patientProfileId: PATIENT_PROFILE_ID,
      patientName: 'Pat Placeholder',
      lastMessageAt: '2026-10-18T07:10:00.000Z',
      unreadCount: 3,
      lastPreview: 'Demo message (fake): my cough got worse overnight…',
      waitingMinutes: 185,
      closingSoon: true,
    },
    {
      id: 'mth-demo-2',
      patientProfileId: 'prf-patient-2',
      patientName: 'Sam Example',
      lastMessageAt: '2026-10-18T08:45:00.000Z',
      unreadCount: 1,
      lastPreview: 'Demo message (fake): when should I take the new tablets?',
      waitingMinutes: 90,
      closingSoon: false,
    },
    {
      id: 'mth-demo-3',
      patientProfileId: 'prf-patient-3',
      patientName: 'Quinn Example',
      lastMessageAt: '2026-10-17T16:20:00.000Z',
      unreadCount: 0,
      lastPreview: 'Demo message (fake): thanks doctor!',
      waitingMinutes: null,
      closingSoon: false,
    },
    {
      id: 'mth-demo-4',
      patientProfileId: 'prf-patient-6',
      patientName: 'Casey Fixture',
      lastMessageAt: '2026-10-18T08:00:00.000Z',
      unreadCount: 2,
      lastPreview: 'Demo message (fake): pharmacy says my order is not ready…',
      waitingMinutes: 120,
      closingSoon: true,
    },
  ];

  // Notification centre (issue #107). Covers every category, an unread and a
  // read row, and one deliberately unknown kind so the generic rendering path
  // is visible in `npm run dev:mock`.
  const notifications: Notification[] = [
    {
      id: 'ntf-demo-1',
      kind: 'appointment_booked',
      title: 'Appointment confirmed',
      body: 'Demo appointment with Dr. Ficticia Example (fake) on 18 Oct at 09:00.',
      link: '/patient/appointments',
      readAt: null,
      createdAt: '2026-10-18T07:00:00.000Z',
    },
    {
      id: 'ntf-demo-2',
      kind: 'result_ready',
      title: 'A result is ready',
      body: 'Demo full blood count (fake) has been added to your records.',
      link: '/patient/records',
      readAt: null,
      createdAt: '2026-10-18T08:10:00.000Z',
    },
    {
      id: 'ntf-demo-3',
      kind: 'payment_escrowed',
      title: 'Payment held in escrow',
      body: 'Your demo payment is held until the pharmacy fulfils the order (fake).',
      link: '/payments',
      readAt: '2026-10-17T10:06:00.000Z',
      createdAt: '2026-10-17T10:05:00.000Z',
    },
    {
      id: 'ntf-demo-4',
      kind: 'message_received',
      title: 'New message from Dr. Ficticia Example',
      body: 'Demo message (fake): your test results look fine, no action needed.',
      link: '/care',
      readAt: null,
      createdAt: '2026-10-17T16:20:00.000Z',
    },
    {
      id: 'ntf-demo-5',
      kind: 'system_announcement',
      title: 'Scheduled maintenance',
      body: 'Demo announcement (fake): the service will be unavailable for a few minutes.',
      link: null,
      readAt: '2026-10-16T09:00:00.000Z',
      createdAt: '2026-10-16T08:00:00.000Z',
    },
    {
      id: 'ntf-demo-6',
      kind: 'referral_accepted',
      title: 'Referral accepted',
      body: 'Your demo referral to Cardiology was accepted (fake).',
      link: '/care',
      readAt: null,
      createdAt: '2026-10-15T11:30:00.000Z',
    },
  ];

  const consultationAddenda: ConsultationAddendum[] = [
    {
      id: 'cad-demo-1',
      noteId: 'not-demo-signed',
      content: 'Demo addendum (fake): patient called to confirm dosage.',
      createdAt: '2026-10-16T12:00:00.000Z',
    },
  ];

  const consultationNotes: ConsultationNote[] = [
    {
      id: 'not-demo-unsigned',
      appointmentId: 'apt-demo-2',
      content:
        'Demo consultation note (fake). Patient reports mild symptoms. Plan: rest, fluids, review in one week. No real medical data lives in this fixture.',
      signedAt: null,
      signedBy: null,
      autoSignOffAt: '2026-10-19T09:00:00.000Z',
      addenda: [],
    },
    {
      id: 'not-demo-signed',
      appointmentId: 'apt-demo-1',
      content: 'Demo consultation note (fake), already signed off.',
      signedAt: '2026-10-18T08:35:00.000Z',
      signedBy: 'Dr. Demo Doctor (fake)',
      autoSignOffAt: null,
      addenda: consultationAddenda.filter((a) => a.noteId === 'not-demo-signed'),
    },
  ];

  const insights: DoctorPracticeInsights = {
    doctorProfileId: DOCTOR_PROFILE_ID,
    range: { preset: '30d', startDate: '2026-09-18', endDate: '2026-10-18' },
    generatedAt: '2026-10-18T06:00:00.000Z',
    utilisation: {
      weeks: [
        {
          weekLabel: 'Sep 21',
          startDate: '2026-09-21',
          endDate: '2026-09-27',
          offeredSlots: 40,
          bookedSlots: 31,
          completedSlots: 28,
          utilisationRate: 77.5,
        },
        {
          weekLabel: 'Sep 28',
          startDate: '2026-09-28',
          endDate: '2026-10-04',
          offeredSlots: 40,
          bookedSlots: 34,
          completedSlots: 30,
          utilisationRate: 85,
        },
        {
          weekLabel: 'Oct 5',
          startDate: '2026-10-05',
          endDate: '2026-10-11',
          offeredSlots: 40,
          bookedSlots: 26,
          completedSlots: 24,
          utilisationRate: 65,
        },
        {
          weekLabel: 'Oct 12',
          startDate: '2026-10-12',
          endDate: '2026-10-18',
          offeredSlots: 40,
          bookedSlots: 33,
          completedSlots: 21,
          utilisationRate: 82.5,
        },
      ],
      overallOfferedSlots: 160,
      overallBookedSlots: 124,
      overallUtilisationRate: 77.5,
      sampleSizeWarning: false,
    },
    noShows: {
      totalScheduled: 124,
      completedVisits: 103,
      noShows: 9,
      lateCancellations: 5,
      onTimeCancellations: 7,
      noShowRate: 7.3,
      lateCancelRate: 4,
      sampleSizeWarning: false,
    },
    referrals: {
      totalSent: 14,
      totalAccepted: 10,
      totalPending: 4,
      averageAcceptanceHours: 30.5,
      medianAcceptanceHours: 22,
      breakdownUnder24h: 6,
      breakdown24to48h: 3,
      breakdownOver48h: 1,
      sampleSizeWarning: false,
    },
    messages: {
      totalThreads: 38,
      averageFirstResponseMinutes: 74,
      medianFirstResponseMinutes: 41,
      respondedWithin2hCount: 24,
      respondedWithin24hCount: 35,
      rateWithin2h: 63.2,
      sampleSizeWarning: false,
    },
  };

  const facilityInsights: FacilityPerformanceInsights = {
    facilityId: FACILITY_ID,
    range: { preset: '30d', startDate: '2026-09-18', endDate: '2026-10-18' },
    generatedAt: '2026-10-18T06:00:00.000Z',
    turnaround: {
      fulfilledCount: 68,
      medianHours: 3.5,
      p90Hours: 27.4,
      minHours: 0.4,
      maxHours: 51.2,
      within1h: 12,
      within4h: 38,
      within24h: 61,
      over24h: 7,
      sampleSizeWarning: false,
    },
    volumeByDay: [
      { date: '2026-10-12', received: 9, fulfilled: 8, rejected: 1 },
      { date: '2026-10-13', received: 11, fulfilled: 9, rejected: 2 },
      { date: '2026-10-14', received: 7, fulfilled: 7, rejected: 0 },
      { date: '2026-10-15', received: 12, fulfilled: 10, rejected: 1 },
      { date: '2026-10-16', received: 10, fulfilled: 9, rejected: 1 },
      { date: '2026-10-17', received: 8, fulfilled: 6, rejected: 2 },
      { date: '2026-10-18', received: 5, fulfilled: 4, rejected: 0 },
    ],
    rejectionReasons: [
      { code: 'out_of_stock', label: 'Out of stock', count: 4, percentage: 57.1 },
      { code: 'prescription_invalid', label: 'Prescription invalid', count: 2, percentage: 28.6 },
      { code: 'patient_unreachable', label: 'Patient unreachable', count: 1, percentage: 14.3 },
    ],
    disputes: {
      totalOrders: 68,
      disputedOrders: 3,
      disputeRate: 4.4,
      resolvedInFacilityFavour: 1,
      resolvedInPatientFavour: 1,
      openDisputes: 1,
      averageResolutionHours: 40.5,
      sampleSizeWarning: false,
    },
  };

  const facilities: FacilityWithDistance[] = [
    {
      id: FACILITY_ID,
      userId: 'usr-facility-demo',
      name: 'Demo Pharmacy (fake)',
      type: 'pharmacy',
      location: {
        address: '1 Fixture Lane',
        city: 'Sampleton',
        latitude: 6.5244,
        longitude: 3.3792,
      },
      distanceKm: null,
      isOpen: true,
      phone: '+000-000-0001 (fake)',
      rating: 4.6,
    },
    {
      id: 'fac-demo-lab',
      userId: 'usr-facility-lab',
      name: 'Demo Lab (fake)',
      type: 'lab',
      location: {
        address: '2 Fixture Lane',
        city: 'Sampleton',
        latitude: 6.5312,
        longitude: 3.3915,
      },
      distanceKm: null,
      isOpen: true,
      phone: '+000-000-0002 (fake)',
      rating: 4.2,
    },
    {
      id: 'fac-demo-pharmacy-2',
      userId: 'usr-facility-pharmacy-2',
      name: 'Example Chemist (fake)',
      type: 'pharmacy',
      location: {
        address: '3 Example Street',
        city: 'Mockford',
        latitude: 6.6,
        longitude: 3.45,
      },
      distanceKm: null,
      isOpen: false,
      phone: '+000-000-0003 (fake)',
      rating: 3.9,
    },
  ];

  const openingHours: FacilityOpeningHours[] = [
    { day: 'monday', closed: false, opensAt: '09:00', closesAt: '18:00' },
    { day: 'tuesday', closed: false, opensAt: '09:00', closesAt: '18:00' },
    { day: 'wednesday', closed: false, opensAt: '09:00', closesAt: '18:00' },
    { day: 'thursday', closed: false, opensAt: '09:00', closesAt: '18:00' },
    { day: 'friday', closed: false, opensAt: '09:00', closesAt: '18:00' },
    { day: 'saturday', closed: false, opensAt: '10:00', closesAt: '16:00' },
    { day: 'sunday', closed: true, opensAt: null, closesAt: null },
  ];

  const facilitySettings: FacilitySettings[] = [
    {
      facilityId: FACILITY_ID,
      name: 'Demo Pharmacy (fake)',
      type: 'pharmacy',
      address: '1 Fixture Lane',
      city: 'Sampleton',
      latitude: 6.5244,
      longitude: 3.3792,
      phone: '+000 000 0001',
      email: 'demo.pharmacy@example.test',
      openingHours,
      updatedAt: '2026-10-18T09:00:00.000Z',
    },
    {
      facilityId: 'fac-main',
      name: 'Central Pharmacy & Diagnostic Center (fake)',
      type: 'pharmacy',
      address: '12 Fixture High Street',
      city: 'Sampleton',
      latitude: 6.5244,
      longitude: 3.3792,
      phone: '+000 000 0012',
      email: 'central.pharmacy@example.test',
      openingHours,
      updatedAt: '2026-10-18T09:00:00.000Z',
    },
  ];

  const catalogItems: CatalogItem[] = [
    {
      code: 'MED-AMOX-500',
      name: 'Amoxicillin 500mg (30 capsules) (fake)',
      type: 'pharmacy',
      description: 'Demo catalog fixture',
    },
    {
      code: 'MED-METF-850',
      name: 'Metformin 850mg (60 tablets) (fake)',
      type: 'pharmacy',
      description: 'Demo catalog fixture',
    },
    {
      code: 'MED-VITD-1000',
      name: 'Vitamin D 1000 IU (30 tablets) (fake)',
      type: 'pharmacy',
      description: 'Demo catalog fixture',
    },
    {
      code: 'LAB-FBC',
      name: 'Full blood count (fake)',
      type: 'lab',
      description: 'Demo catalog fixture',
    },
    {
      code: 'LAB-LIPID',
      name: 'Fasting lipid panel (fake)',
      type: 'lab',
      description: 'Demo catalog fixture',
    },
  ];

  const priceSeeds: Array<{
    code: string;
    name: string;
    asset: FacilityPrice['asset'];
    versions: Array<{ amountStroops: string; effectiveFrom: string }>;
  }> = [
    {
      code: 'MED-AMOX-500',
      name: 'Amoxicillin 500mg (30 capsules) (fake)',
      asset: 'XLM',
      versions: [
        { amountStroops: '250000000', effectiveFrom: '2026-09-01T00:00:00.000Z' },
        { amountStroops: '275000000', effectiveFrom: '2026-11-10T00:00:00.000Z' },
      ],
    },
    {
      code: 'MED-METF-850',
      name: 'Metformin 850mg (60 tablets) (fake)',
      asset: 'XLM',
      versions: [
        { amountStroops: '180000000', effectiveFrom: '2026-09-01T00:00:00.000Z' },
        { amountStroops: '190000000', effectiveFrom: '2026-11-01T00:00:00.000Z' },
      ],
    },
    {
      code: 'LAB-FBC',
      name: 'Full blood count (fake)',
      asset: 'XLM',
      versions: [{ amountStroops: '120000000', effectiveFrom: '2026-09-15T00:00:00.000Z' }],
    },
    {
      code: 'LAB-LIPID',
      name: 'Fasting lipid panel (fake)',
      asset: 'USDC',
      versions: [{ amountStroops: '20000000', effectiveFrom: '2026-09-15T00:00:00.000Z' }],
    },
  ];

  // The demo lab's own list (issue #427) covers every state the order form
  // shows: priced, priced only in another asset, scheduled, and retired
  // (docforum-core publishes a zero amount to retire an item).
  const labPriceSeeds: typeof priceSeeds = [
    {
      code: 'LAB-FBC',
      name: 'Full blood count (fake)',
      asset: 'XLM',
      versions: [
        { amountStroops: '20000000', effectiveFrom: '2026-09-01T00:00:00.000Z' },
        { amountStroops: '25000000', effectiveFrom: '2026-11-01T00:00:00.000Z' },
        { amountStroops: '30000000', effectiveFrom: '2099-01-01T00:00:00.000Z' },
      ],
    },
    {
      code: 'LAB-LIPID',
      name: 'Fasting lipid panel (fake)',
      asset: 'USDC',
      versions: [{ amountStroops: '20000000', effectiveFrom: '2026-09-15T00:00:00.000Z' }],
    },
    {
      code: 'LAB-HBA1C',
      name: 'HbA1c (fake)',
      asset: 'XLM',
      versions: [{ amountStroops: '40000000', effectiveFrom: '2099-01-01T00:00:00.000Z' }],
    },
    {
      code: 'LAB-ESR',
      name: 'Erythrocyte sedimentation rate (fake)',
      asset: 'XLM',
      versions: [
        { amountStroops: '15000000', effectiveFrom: '2026-09-01T00:00:00.000Z' },
        { amountStroops: '0', effectiveFrom: '2026-11-01T00:00:00.000Z' },
      ],
    },
  ];

  const pricesFor = (facilityId: string, seeds: typeof priceSeeds): FacilityPrice[] =>
    seeds.flatMap((seed) =>
      seed.versions.map((version, index) => ({
        id: `prc-${facilityId}-${seed.code}-${index}`,
        facilityId,
        catalogItemCode: seed.code,
        catalogItemName: seed.name,
        asset: seed.asset,
        amountStroops: version.amountStroops,
        effectiveFrom: version.effectiveFrom,
        createdAt: version.effectiveFrom,
      })),
    );

  const facilityPrices: FacilityPrice[] = [
    ...pricesFor(FACILITY_ID, priceSeeds),
    ...pricesFor('fac-demo-lab', labPriceSeeds),
  ];

  const facilityMembers: FacilityMember[] = [
    {
      id: 'fmb-demo-owner',
      facilityId: FACILITY_ID,
      userId: 'usr-facility-demo',
      fullName: 'Frank Facility (fake)',
      email: 'frank.facility@example.test',
      role: 'owner',
      joinedAt: '2026-01-10T09:00:00.000Z',
      isCurrentUser: true,
    },
    {
      id: 'fmb-demo-staff',
      facilityId: FACILITY_ID,
      userId: 'usr-facility-staff',
      fullName: 'Mo Example (fake)',
      email: 'mo.example@example.test',
      role: 'staff',
      joinedAt: '2026-02-14T09:00:00.000Z',
      isCurrentUser: false,
    },
  ];

  const facilityInvites: FacilityInvite[] = [
    {
      id: 'inv-demo-1',
      facilityId: FACILITY_ID,
      email: 'new.staff@example.test',
      role: 'staff',
      invitedBy: 'usr-facility-demo',
      invitedAt: '2026-10-15T09:00:00.000Z',
      expiresAt: '2026-10-22T09:00:00.000Z',
      status: 'pending',
    },
  ];

  const fulfillmentQueue: FulfillmentQueueItem[] = [
    {
      id: 'fuq-demo-1',
      facilityId: FACILITY_ID,
      orderId: 'ord-demo-rx-1',
      orderItemId: 'itm-demo-rx1-amox',
      fulfillmentRecordId: 'ful-req-demo-rx-1',
      fulfillmentItemId: 'fit-demo-rx1-amox',
      orderType: 'prescription',
      patientName: 'Pat Placeholder',
      patientProfileId: PATIENT_PROFILE_ID,
      itemName: 'Demo Amoxicillin 500mg (fake)',
      instructions: 'Demo instructions (fake): one capsule three times daily for five days.',
      status: 'partially_dispensed',
      receivedAt: '2026-10-18T07:30:00.000Z',
      quantityPrescribed: 30,
      quantityDispensed: 20,
      quantityOutstanding: 10,
      unit: 'capsules',
      // One-shot item: the record already used its PATCH; the remainder
      // must be rerouted from the order, never dispensed again here.
      canDispense: false,
      attribution: {
        action: 'dispensed',
        performedByUserId: 'usr-facility-staff',
        performedByName: 'Mo Example (fake)',
        performedByEmail: 'mo.example@example.test',
        performedByRole: 'staff',
        timestamp: '2026-10-18T08:10:00.000Z',
        notes: 'Demo partial dispense (fake): 20 of 30 capsules supplied.',
      },
    },
    {
      id: 'fuq-demo-4',
      facilityId: FACILITY_ID,
      orderId: 'ord-demo-rx-1',
      orderItemId: 'itm-demo-rx1-ibu',
      fulfillmentRecordId: 'ful-req-demo-rx-1',
      fulfillmentItemId: 'fit-demo-rx1-ibu',
      orderType: 'prescription',
      patientName: 'Pat Placeholder',
      patientProfileId: PATIENT_PROFILE_ID,
      itemName: 'Demo Ibuprofen 200mg (fake)',
      instructions: 'Demo instructions (fake): take one tablet with food as needed.',
      status: 'fulfilled',
      receivedAt: '2026-10-18T07:30:00.000Z',
      quantityPrescribed: 20,
      quantityDispensed: 20,
      quantityOutstanding: 0,
      unit: 'tablets',
      canDispense: false,
      attribution: {
        action: 'dispensed',
        performedByUserId: 'usr-facility-staff',
        performedByName: 'Mo Example (fake)',
        performedByEmail: 'mo.example@example.test',
        performedByRole: 'staff',
        timestamp: '2026-10-18T08:12:00.000Z',
        notes: null,
      },
    },
    {
      id: 'fuq-demo-5',
      facilityId: FACILITY_ID,
      orderId: 'ord-demo-rx-1',
      orderItemId: 'itm-demo-rx1-vit',
      fulfillmentRecordId: 'ful-req-demo-rx-1',
      fulfillmentItemId: 'fit-demo-rx1-vit',
      orderType: 'prescription',
      patientName: 'Pat Placeholder',
      patientProfileId: PATIENT_PROFILE_ID,
      itemName: 'Demo Vitamin D 1000 IU (fake)',
      instructions: 'Demo instructions (fake): one capsule daily.',
      status: 'pending',
      receivedAt: '2026-10-18T07:30:00.000Z',
      quantityPrescribed: 10,
      quantityDispensed: 0,
      quantityOutstanding: 10,
      unit: 'capsules',
      canDispense: true,
      attribution: null,
    },
    {
      id: 'fuq-demo-6',
      facilityId: FACILITY_ID,
      orderId: 'ord-demo-rx-3',
      orderItemId: 'itm-demo-rx3-unlisted',
      fulfillmentRecordId: 'ful-req-demo-rx-3',
      fulfillmentItemId: 'fit-demo-rx3-unlisted',
      orderType: 'prescription',
      patientName: 'Jordan Example (fake)',
      patientProfileId: PATIENT_PROFILE_ID,
      itemName: 'Demo Herbal Compound Drop 50mg (fake)',
      instructions: 'Demo instructions (fake): confirm exact formulation before dispensing.',
      status: 'pending',
      receivedAt: '2026-10-18T08:45:00.000Z',
      quantityPrescribed: 1,
      quantityDispensed: 0,
      quantityOutstanding: 1,
      unit: 'bottle',
      canDispense: true,
      flaggedForPharmacistReview: true,
      attribution: null,
    },
    {
      id: 'fuq-demo-2',
      facilityId: FACILITY_ID,
      orderId: 'ord-demo-lab-1',
      orderItemId: 'itm-demo-lab1-panel',
      fulfillmentRecordId: 'ful-req-demo-lab-1',
      fulfillmentItemId: 'fit-demo-lab1-panel',
      orderType: 'lab',
      patientName: 'Pat Placeholder',
      patientProfileId: PATIENT_PROFILE_ID,
      itemName: 'Demo blood panel (fake)',
      instructions: 'Demo instructions (fake): fasting sample required.',
      status: 'pending',
      receivedAt: '2026-10-18T08:05:00.000Z',
      quantityPrescribed: 1,
      quantityDispensed: 0,
      quantityOutstanding: 1,
      unit: 'sample',
      canDispense: true,
      attribution: null,
    },
    {
      id: 'fuq-demo-3',
      facilityId: FACILITY_ID,
      orderId: 'ord-demo-rx-2',
      orderItemId: 'itm-demo-rx2-metformin',
      fulfillmentRecordId: 'ful-req-demo-rx-2',
      fulfillmentItemId: 'fit-demo-rx2-metformin',
      orderType: 'prescription',
      patientName: 'Pat Placeholder',
      patientProfileId: PATIENT_PROFILE_ID,
      itemName: 'Demo Metformin 850mg (fake)',
      instructions: null,
      status: 'fulfilled',
      receivedAt: '2026-10-17T14:00:00.000Z',
      quantityPrescribed: 30,
      quantityDispensed: 30,
      quantityOutstanding: 0,
      unit: 'tablets',
      canDispense: false,
      attribution: {
        action: 'dispensed',
        performedByUserId: 'usr-facility-staff',
        performedByName: 'Mo Example (fake)',
        performedByEmail: 'mo.example@example.test',
        performedByRole: 'staff',
        timestamp: '2026-10-17T14:40:00.000Z',
        notes: 'Demo attribution (fake).',
      },
    },
  ];

  const patientOrders: PatientOrder[] = [
    // The dependent's own order, distinct from the guardian's (issue #295).
    {
      id: 'ord-dependent-rx-1',
      patientProfileId: DEPENDENT_PROFILE_ID,
      orderType: 'prescription',
      version: 1,
      supersedesId: null,
      status: 'active',
      issuedAt: '2026-09-15T09:30:00.000Z',
      issuedByDoctorName: 'Dr. Ficticia Example (fake)',
      requiresFacilitySelection: true,
      selectedFacility: null,
      medicationOrTest: 'Demo Child Paracetamol 120mg (fake)',
      expiresAt: '2026-10-15T09:30:00.000Z',
      fulfillmentStatus: 'unfulfilled',
      items: [
        {
          id: 'ito-dependent-1',
          orderId: 'ord-dependent-rx-1',
          name: 'Demo Child Paracetamol 120mg (fake)',
          quantityPrescribed: 20,
          quantityDispensed: 0,
          quantityOutstanding: 20,
          unit: 'tablets',
          status: 'pending',
          canDispense: true,
        },
      ],
      medication: 'Demo Child Paracetamol 120mg (fake)',
      catalogItemCode: 'MED-PARA-120',
      dose: 'One dose every six hours as needed',
      quantity: '20 tablets',
      instructions: 'Demo dependent fixture instruction (not real).',
    },
    {
      id: 'ord-demo-rx-102',
      patientProfileId: PATIENT_PROFILE_ID,
      orderType: 'prescription',
      version: 2,
      supersedesId: 'ord-demo-rx-101',
      status: 'active',
      issuedAt: '2026-10-18T08:30:00.000Z',
      issuedByDoctorName: 'Dr. Ficticia Example (fake)',
      requiresFacilitySelection: true,
      selectedFacility: null,
      medication: 'Demo Amoxicillin 500mg (fake)',
      catalogItemCode: 'MED-AMOX-500',
      dose: 'One capsule three times daily',
      quantity: '30 capsules',
      instructions: 'Demo instructions (fake): take with food for ten days.',
    },
    {
      id: 'ord-demo-rx-101',
      patientProfileId: PATIENT_PROFILE_ID,
      orderType: 'prescription',
      version: 1,
      supersedesId: null,
      status: 'superseded',
      issuedAt: '2026-10-17T08:30:00.000Z',
      issuedByDoctorName: 'Dr. Ficticia Example (fake)',
      requiresFacilitySelection: true,
      selectedFacility: null,
      medication: 'Demo Amoxicillin 250mg (fake)',
      dose: 'One capsule three times daily',
      quantity: '30 capsules',
      instructions: 'Superseded by a corrected dose.',
    },
    {
      id: 'ord-demo-lab-101',
      patientProfileId: PATIENT_PROFILE_ID,
      orderType: 'lab_order',
      version: 1,
      supersedesId: null,
      status: 'active',
      issuedAt: '2026-10-18T09:00:00.000Z',
      issuedByDoctorName: 'Dr. Ficticia Example (fake)',
      requiresFacilitySelection: true,
      selectedFacility: null,
      testName: 'Demo full blood count (fake)',
      catalogItemCode: 'LAB-FBC',
      fastingRequired: true,
      instructions: 'Demo instructions (fake): fasting sample required.',
    },
    {
      id: 'ord-demo-rx-100',
      patientProfileId: PATIENT_PROFILE_ID,
      orderType: 'prescription',
      version: 1,
      supersedesId: null,
      status: 'completed',
      issuedAt: '2026-09-20T08:30:00.000Z',
      issuedByDoctorName: 'Dr. Ficticia Example (fake)',
      requiresFacilitySelection: true,
      selectedFacility: {
        id: FACILITY_ID,
        name: 'Demo Pharmacy (fake)',
        type: 'pharmacy',
        isOpen: true,
      },
      medication: 'Demo Vitamin D 1000 IU (fake)',
      dose: 'One tablet daily',
      quantity: '30 tablets',
      instructions: null,
    },
    {
      // Cancelled — backs the refunded payment intent below (issue #61):
      // the order fell through and the escrow came back to the patient.
      id: 'ord-demo-rx-103',
      patientProfileId: PATIENT_PROFILE_ID,
      orderType: 'prescription',
      version: 1,
      supersedesId: null,
      status: 'cancelled',
      issuedAt: '2026-10-14T11:00:00.000Z',
      issuedByDoctorName: 'Dr. Ficticia Example (fake)',
      requiresFacilitySelection: false,
      selectedFacility: {
        id: FACILITY_ID,
        name: 'Demo Pharmacy (fake)',
        type: 'pharmacy',
        isOpen: true,
      },
      medication: 'Demo Insulin pen (fake)',
      dose: 'One injection nightly',
      quantity: '1 pen',
      instructions: null,
    },
    {
      // Active — its payment failed, so the panel shows "contact support"
      // (issue #61).
      id: 'ord-demo-rx-104',
      patientProfileId: PATIENT_PROFILE_ID,
      orderType: 'prescription',
      version: 1,
      supersedesId: null,
      status: 'active',
      issuedAt: '2026-10-17T15:00:00.000Z',
      issuedByDoctorName: 'Dr. Ficticia Example (fake)',
      requiresFacilitySelection: true,
      selectedFacility: {
        id: FACILITY_ID,
        name: 'Demo Pharmacy (fake)',
        type: 'pharmacy',
        isOpen: true,
      },
      medication: 'Demo blood thinners (fake)',
      dose: 'One tablet in the morning',
      quantity: '28 tablets',
      instructions: null,
    },
  ];

  const orders: PatientOrder[] = [
    {
      id: 'ord-demo-rx-1',
      orderType: 'prescription',
      patientProfileId: PATIENT_PROFILE_ID,
      patientName: 'Pat Placeholder',
      medicationOrTest: 'Demo partial prescription (fake)',
      medication: 'Demo partial prescription (fake)',
      dose: 'As directed',
      instructions: 'Demo fixture — several items, only some dispensed.',
      issuedAt: '2026-10-17T09:00:00.000Z',
      expiresAt: '2026-11-16T09:00:00.000Z',
      status: 'active',
      version: 1,
      supersedesId: null,
      requiresFacilitySelection: false,
      fulfillmentStatus: 'partially_fulfilled',
      facilityId: FACILITY_ID,
      facilityName: 'Demo Pharmacy (fake)',
      payment: {
        status: 'held',
        heldStroops: '500000000',
        releasedStroops: '0',
        refundedStroops: '0',
        rule: 'Escrow is released per item as each facility confirms dispensing. Undispensed items stay in escrow until they are dispensed, rerouted, or refunded.',
      },
      items: [
        {
          id: 'itm-demo-rx1-amox',
          orderId: 'ord-demo-rx-1',
          name: 'Demo Amoxicillin 500mg (fake)',
          instructions: 'Demo instructions (fake): one capsule three times daily for five days.',
          quantityPrescribed: 30,
          quantityDispensed: 20,
          quantityOutstanding: 10,
          unit: 'capsules',
          status: 'partially_dispensed',
          dispensedByFacilityId: FACILITY_ID,
          dispensedByFacilityName: 'Demo Pharmacy (fake)',
          dispensedAt: '2026-10-18T08:10:00.000Z',
          canDispense: true,
        },
        {
          id: 'itm-demo-rx1-ibu',
          orderId: 'ord-demo-rx-1',
          name: 'Demo Ibuprofen 200mg (fake)',
          instructions: 'Demo instructions (fake): take one tablet with food as needed.',
          quantityPrescribed: 20,
          quantityDispensed: 20,
          quantityOutstanding: 0,
          unit: 'tablets',
          status: 'dispensed',
          dispensedByFacilityId: FACILITY_ID,
          dispensedByFacilityName: 'Demo Pharmacy (fake)',
          dispensedAt: '2026-10-18T08:12:00.000Z',
          canDispense: false,
        },
        {
          id: 'itm-demo-rx1-vit',
          orderId: 'ord-demo-rx-1',
          name: 'Demo Vitamin D 1000 IU (fake)',
          instructions: 'Demo instructions (fake): one capsule daily.',
          quantityPrescribed: 10,
          quantityDispensed: 0,
          quantityOutstanding: 10,
          unit: 'capsules',
          status: 'pending',
          canDispense: true,
        },
        {
          id: 'itm-demo-rx1-cet',
          orderId: 'ord-demo-rx-1',
          name: 'Demo Cetirizine 10mg (fake)',
          instructions: 'Demo instructions (fake): one tablet nightly.',
          quantityPrescribed: 10,
          quantityDispensed: 10,
          quantityOutstanding: 0,
          unit: 'tablets',
          status: 'dispensed_elsewhere',
          dispensedByFacilityId: 'fac-demo-pharmacy-2',
          dispensedByFacilityName: 'Example Chemist (fake)',
          dispensedAt: '2026-10-18T09:00:00.000Z',
          canDispense: false,
          blockedReason: 'This item was already dispensed at Example Chemist (fake).',
        },
      ],
    },
    {
      id: 'ord-demo-lab-1',
      orderType: 'lab_order',
      patientProfileId: PATIENT_PROFILE_ID,
      patientName: 'Pat Placeholder',
      medicationOrTest: 'Demo fasting blood panel (fake)',
      testName: 'Demo fasting blood panel (fake)',
      instructions: 'Demo fixture — sample not collected yet.',
      issuedAt: '2026-10-18T08:00:00.000Z',
      expiresAt: '2026-11-17T08:00:00.000Z',
      status: 'active',
      version: 1,
      supersedesId: null,
      requiresFacilitySelection: false,
      fulfillmentStatus: 'unfulfilled',
      facilityId: FACILITY_ID,
      facilityName: 'Demo Pharmacy (fake)',
      payment: {
        status: 'held',
        heldStroops: '250000000',
        releasedStroops: '0',
        refundedStroops: '0',
        rule: 'The lab order payment is held until the sample is collected. If collection cannot happen, the remaining items can be routed to another lab.',
      },
      items: [
        {
          id: 'itm-demo-lab1-panel',
          orderId: 'ord-demo-lab-1',
          name: 'Demo blood panel (fake)',
          instructions: 'Demo instructions (fake): fasting sample required.',
          quantityPrescribed: 1,
          quantityDispensed: 0,
          quantityOutstanding: 1,
          unit: 'sample',
          status: 'pending',
          canDispense: true,
        },
      ],
    },
    {
      id: 'ord-demo-rx-2',
      orderType: 'prescription',
      patientProfileId: PATIENT_PROFILE_ID,
      patientName: 'Pat Placeholder',
      medicationOrTest: 'Demo Metformin 850mg (fake)',
      medication: 'Demo Metformin 850mg (fake)',
      dose: 'As directed',
      instructions: null,
      issuedAt: '2026-10-15T10:00:00.000Z',
      expiresAt: '2026-11-14T10:00:00.000Z',
      status: 'completed',
      version: 1,
      supersedesId: null,
      requiresFacilitySelection: false,
      fulfillmentStatus: 'fulfilled',
      facilityId: FACILITY_ID,
      facilityName: 'Demo Pharmacy (fake)',
      payment: {
        status: 'released',
        heldStroops: '0',
        releasedStroops: '750000000',
        refundedStroops: '0',
        rule: 'The full escrow amount was released after the facility dispensed every item on this order.',
      },
      items: [
        {
          id: 'itm-demo-rx2-metformin',
          orderId: 'ord-demo-rx-2',
          name: 'Demo Metformin 850mg (fake)',
          instructions: null,
          quantityPrescribed: 30,
          quantityDispensed: 30,
          quantityOutstanding: 0,
          unit: 'tablets',
          status: 'dispensed',
          dispensedByFacilityId: FACILITY_ID,
          dispensedByFacilityName: 'Demo Pharmacy (fake)',
          dispensedAt: '2026-10-17T14:40:00.000Z',
          canDispense: false,
        },
      ],
    },
  ];

  const orderFacilities: Record<string, QualifiedOrderFacility[]> = {
    'ord-demo-rx-102': [
      {
        id: FACILITY_ID,
        userId: 'usr-facility-demo',
        name: 'Demo Pharmacy (fake)',
        type: 'pharmacy',
        location: {
          address: '1 Fixture Lane',
          city: 'Sampleton',
          latitude: 6.5244,
          longitude: 3.3792,
        },
        isOpen: true,
        capabilities: ['Prescription dispensing'],
      },
      {
        id: 'fac-demo-pharmacy-2',
        userId: 'usr-facility-pharmacy-2',
        name: 'Example Chemist (fake)',
        type: 'pharmacy',
        location: {
          address: '3 Example Street',
          city: 'Mockford',
          latitude: 6.6,
          longitude: 3.45,
        },
        isOpen: false,
        capabilities: ['Prescription dispensing'],
      },
    ],
    'ord-demo-rx-101': [
      {
        id: FACILITY_ID,
        userId: 'usr-facility-demo',
        name: 'Demo Pharmacy (fake)',
        type: 'pharmacy',
        location: {
          address: '1 Fixture Lane',
          city: 'Sampleton',
          latitude: 6.5244,
          longitude: 3.3792,
        },
        isOpen: true,
        capabilities: ['Prescription dispensing'],
      },
    ],
    'ord-demo-lab-101': [
      {
        id: 'fac-demo-lab',
        userId: 'usr-facility-lab',
        name: 'Demo Lab (fake)',
        type: 'lab',
        location: {
          address: '2 Fixture Lane',
          city: 'Sampleton',
          latitude: 6.5312,
          longitude: 3.3915,
        },
        isOpen: true,
        capabilities: ['Sample collection', 'Lab result delivery'],
      },
    ],
  };

  const apiKeys: FacilityApiKey[] = [
    {
      id: 'key-demo-1',
      facilityId: FACILITY_ID,
      name: 'Demo Lab Information System (fake)',
      prefix: 'df_live_demo1234',
      scopes: ['orders.read', 'orders.write'],
      lastUsedAt: '2026-10-18T08:00:00.000Z',
      revokedAt: null,
      createdAt: '2026-09-20T09:00:00.000Z',
    },
    {
      id: 'key-demo-2',
      facilityId: FACILITY_ID,
      name: 'Demo Inventory Sync (fake)',
      prefix: 'df_live_demo5678',
      scopes: [],
      lastUsedAt: null,
      revokedAt: null,
      createdAt: '2026-10-01T09:00:00.000Z',
    },
  ];

  const webhookEndpoints: WebhookEndpoint[] = [
    {
      id: 'whk-demo-1',
      facilityId: FACILITY_ID,
      url: 'https://lab.example.test/webhooks/docforum',
      events: ['order.created', 'order.assigned', 'order.fulfilled'],
      secretPrefix: 'whsec_demo',
      active: true,
      lastDeliveryAt: '2026-10-18T08:05:00.000Z',
      createdAt: '2026-09-20T09:00:00.000Z',
      updatedAt: '2026-10-10T09:00:00.000Z',
    },
  ];

  const webhookDeliveries: WebhookDelivery[] = [
    {
      id: 'whd-demo-1',
      endpointId: 'whk-demo-1',
      event: 'order.created',
      status: 'success',
      responseStatusCode: 200,
      errorMessage: null,
      attemptCount: 1,
      deliveredAt: '2026-10-18T08:05:00.000Z',
      createdAt: '2026-10-18T08:05:00.000Z',
    },
    {
      id: 'whd-demo-2',
      endpointId: 'whk-demo-1',
      event: 'order.fulfilled',
      status: 'failed',
      responseStatusCode: 500,
      errorMessage: 'Mock API: simulated 500 from receiver',
      attemptCount: 3,
      deliveredAt: null,
      createdAt: '2026-10-17T12:00:00.000Z',
    },
  ];

  const walletLink: WalletLink = {
    id: 'wln-demo-1',
    facilityId: FACILITY_ID,
    stellarPublicKey: 'GDEMOFAKEKEY000000000000000000000000000000000000000000000000',
    effectiveAt: '2026-09-20T09:00:00.000Z',
    createdAt: '2026-09-20T09:00:00.000Z',
    updatedAt: '2026-09-20T09:00:00.000Z',
  };
  const paymentIntents: PaymentIntent[] = [
    {
      // Held in escrow — backs ord-demo-rx-102.
      id: 'pin-demo-1',
      orderType: 'prescription',
      orderId: 'ord-demo-rx-102',
      status: 'escrowed',
      patientProfileId: PATIENT_PROFILE_ID,
      facilityId: FACILITY_ID,
      amountStroops: '500000000',
      escrowId: 'esc-demo-1 (fake)',
      stellarTxHash: 'txdemo000000000000000000000000000000000000000000000000000000000001',
      sorobanContractId: 'CD demo contract (fake)',
      createdAt: '2026-10-17T10:00:00.000Z',
      updatedAt: '2026-10-17T10:05:00.000Z',
    },
    {
      // Never funded — backs ord-demo-lab-101; also what the pay-with-wallet
      // panel (issue #59, behind its default-off flag) acts on in dev.
      id: 'pin-demo-2',
      orderType: 'lab_order',
      orderId: 'ord-demo-lab-101',
      status: 'created',
      patientProfileId: 'prf-patient-2',
      facilityId: FACILITY_ID,
      amountStroops: '250000000',
      escrowId: null,
      stellarTxHash: null,
      sorobanContractId: null,
      createdAt: '2026-10-18T08:10:00.000Z',
      updatedAt: '2026-10-18T08:10:00.000Z',
    },
    {
      // Released — backs the completed ord-demo-rx-100.
      id: 'pin-demo-3',
      orderType: 'prescription',
      orderId: 'ord-demo-rx-100',
      status: 'released',
      patientProfileId: 'prf-patient-3',
      facilityId: FACILITY_ID,
      amountStroops: '750000000',
      escrowId: 'esc-demo-3 (fake)',
      stellarTxHash: 'txdemo000000000000000000000000000000000000000000000000000000000003',
      sorobanContractId: 'CD demo contract (fake)',
      createdAt: '2026-10-15T10:00:00.000Z',
      updatedAt: '2026-10-16T09:00:00.000Z',
    },
    {
      // Refunded — backs the cancelled ord-demo-rx-103 (issue #61).
      id: 'pin-demo-4',
      orderType: 'prescription',
      orderId: 'ord-demo-rx-103',
      status: 'refunded',
      patientProfileId: PATIENT_PROFILE_ID,
      facilityId: FACILITY_ID,
      amountStroops: '40000000',
      escrowId: 'esc-demo-4 (fake)',
      stellarTxHash: 'txdemo000000000000000000000000000000000000000000000000000000000004',
      sorobanContractId: 'CD demo contract (fake)',
      createdAt: '2026-10-14T11:05:00.000Z',
      updatedAt: '2026-10-15T16:00:00.000Z',
    },
    {
      // Failed — backs ord-demo-rx-104 (issue #61); the panel says to
      // contact support. ord-demo-rx-101 (superseded) deliberately has no
      // intent at all, so the panel hides there.
      id: 'pin-demo-5',
      orderType: 'prescription',
      orderId: 'ord-demo-rx-104',
      status: 'failed',
      patientProfileId: PATIENT_PROFILE_ID,
      facilityId: FACILITY_ID,
      amountStroops: '1250000000',
      escrowId: null,
      stellarTxHash: null,
      sorobanContractId: null,
      createdAt: '2026-10-17T15:05:00.000Z',
      updatedAt: '2026-10-17T15:06:00.000Z',
    },
    // Escrow held for the seeded fulfilment disputes below.
    {
      id: 'pin-dispute-demo-1',
      orderType: 'prescription',
      orderId: 'ord-demo-rx-1',
      status: 'escrowed',
      patientProfileId: PATIENT_PROFILE_ID,
      facilityId: FACILITY_ID,
      amountStroops: '500000000',
      escrowId: 'esc-dispute-demo-1 (fake)',
      stellarTxHash: 'txdemo000000000000000000000000000000000000000000000000000000000011',
      sorobanContractId: 'CD demo contract (fake)',
      createdAt: '2026-10-14T08:05:00.000Z',
      updatedAt: '2026-10-14T08:10:00.000Z',
    },
    {
      id: 'pin-dispute-demo-2',
      orderType: 'lab_order',
      orderId: 'ord-demo-lab-1',
      status: 'escrowed',
      patientProfileId: 'prf-patient-2',
      facilityId: FACILITY_ID,
      amountStroops: '250000000',
      escrowId: 'esc-dispute-demo-2 (fake)',
      stellarTxHash: 'txdemo000000000000000000000000000000000000000000000000000000000012',
      sorobanContractId: 'CD demo contract (fake)',
      createdAt: '2026-10-18T11:20:00.000Z',
      updatedAt: '2026-10-18T11:25:00.000Z',
    },
    {
      id: 'pin-dispute-demo-3',
      orderType: 'prescription',
      orderId: 'ord-demo-rx-2',
      status: 'escrowed',
      patientProfileId: 'prf-patient-3',
      facilityId: FACILITY_ID,
      amountStroops: '750000000',
      escrowId: 'esc-dispute-demo-3 (fake)',
      stellarTxHash: 'txdemo000000000000000000000000000000000000000000000000000000000013',
      sorobanContractId: 'CD demo contract (fake)',
      createdAt: '2026-10-19T15:30:00.000Z',
      updatedAt: '2026-10-19T15:35:00.000Z',
    },
  ];

  // Patient-facing doctors (issue #1/#30). Availability windows are
  // relative to seed time: Dana within a few hours (inside the "today"
  // window), Cora later today, Pia tomorrow (inside the week), Nils and
  // Bea beyond a week, Ravi fully booked (null). Cora practises cardiology
  // only, so a general-practice symptom like "fever" has no doctor inside
  // the "today" window — the dev panel can show a real no-match state.
  const doctors: DoctorSearchResult[] = [
    {
      id: 'doc-demo-derm-1',
      fullName: 'Dr. Dana Placeholder (fake)',
      verificationStatus: 'verified',
      specialties: [SPECIALTIES[0], SPECIALTIES[1]],
      openSlotCount: 4,
      nextAvailableAt: inHours(3),
    },
    {
      id: 'doc-demo-derm-2',
      fullName: 'Dr. Ravi Example (fake)',
      verificationStatus: 'verified',
      specialties: [SPECIALTIES[0]],
      openSlotCount: 0,
      nextAvailableAt: null,
    },
    {
      id: 'doc-demo-cardio-1',
      fullName: 'Dr. Cora Sample (fake)',
      verificationStatus: 'verified',
      specialties: [SPECIALTIES[2]],
      openSlotCount: 2,
      nextAvailableAt: inHours(8),
    },
    {
      id: 'doc-demo-cardio-2',
      fullName: 'Dr. Bea Demo (fake)',
      verificationStatus: 'verified',
      specialties: [SPECIALTIES[2]],
      openSlotCount: 1,
      nextAvailableAt: inHours(10 * 24),
    },
    {
      id: 'doc-demo-gp-1',
      fullName: 'Dr. Pia Fiction (fake)',
      verificationStatus: 'verified',
      specialties: [SPECIALTIES[3], SPECIALTIES[4]],
      openSlotCount: 3,
      nextAvailableAt: inHours(26),
    },
    {
      id: 'doc-demo-neuro-1',
      fullName: 'Dr. Nils Madeup (fake)',
      verificationStatus: 'verified',
      specialties: [SPECIALTIES[5]],
      openSlotCount: 2,
      nextAvailableAt: inHours(9 * 24),
    },
  ];

  // Referrals the demo doctor created (issue #265). One row per status so
  // every pill and both attention badges are reachable in mock mode; ages
  // are relative to seed time. Target names are included because the view
  // assumes core expands them (see types/models/sent-referrals.ts).
  const sentReferrals: SentReferral[] = [
    {
      id: 'ref-sent-pending',
      status: 'pending',
      targetDoctorId: doctors[2].id,
      targetSpecialtyId: SPECIALTIES[2].id,
      targetDoctor: { id: doctors[2].id, fullName: doctors[2].fullName },
      targetSpecialty: SPECIALTIES[2],
      referringDoctorNotifiedAt: null,
      loopFlaggedAt: null,
      loopFlagReason: null,
      noShowCount: 0,
      expiredAt: null,
      expiredReason: null,
      resultingAppointmentId: null,
      createdAt: inHours(-6),
      updatedAt: inHours(-6),
    },
    {
      id: 'ref-sent-loop',
      status: 'pending',
      targetDoctorId: doctors[0].id,
      targetSpecialtyId: SPECIALTIES[0].id,
      targetDoctor: { id: doctors[0].id, fullName: doctors[0].fullName },
      targetSpecialty: SPECIALTIES[0],
      referringDoctorNotifiedAt: null,
      loopFlaggedAt: inHours(-48),
      loopFlagReason: 'Dermatology already appears earlier in this referral chain.',
      noShowCount: 0,
      expiredAt: null,
      expiredReason: null,
      resultingAppointmentId: null,
      createdAt: inHours(-48),
      updatedAt: inHours(-48),
    },
    {
      id: 'ref-sent-expired-notified',
      status: 'expired',
      targetDoctorId: doctors[5].id,
      targetSpecialtyId: SPECIALTIES[5].id,
      targetDoctor: { id: doctors[5].id, fullName: doctors[5].fullName },
      targetSpecialty: SPECIALTIES[5],
      referringDoctorNotifiedAt: inHours(-24),
      loopFlaggedAt: null,
      loopFlagReason: null,
      noShowCount: 2,
      expiredAt: inHours(-24),
      expiredReason: 'no_show',
      resultingAppointmentId: null,
      createdAt: inHours(-72),
      updatedAt: inHours(-24),
    },
    {
      id: 'ref-sent-accepted',
      status: 'accepted',
      targetDoctorId: doctors[3].id,
      targetSpecialtyId: SPECIALTIES[2].id,
      targetDoctor: { id: doctors[3].id, fullName: doctors[3].fullName },
      targetSpecialty: SPECIALTIES[2],
      referringDoctorNotifiedAt: null,
      loopFlaggedAt: null,
      loopFlagReason: null,
      noShowCount: 0,
      expiredAt: null,
      expiredReason: null,
      resultingAppointmentId: 'apt-demo-2',
      createdAt: inHours(-96),
      updatedAt: inHours(-60),
    },
    {
      id: 'ref-sent-completed',
      status: 'completed',
      targetDoctorId: doctors[2].id,
      targetSpecialtyId: SPECIALTIES[2].id,
      targetDoctor: { id: doctors[2].id, fullName: doctors[2].fullName },
      targetSpecialty: SPECIALTIES[2],
      referringDoctorNotifiedAt: null,
      loopFlaggedAt: null,
      loopFlagReason: null,
      noShowCount: 0,
      expiredAt: null,
      expiredReason: null,
      resultingAppointmentId: 'apt-demo-1',
      createdAt: inHours(-7 * 24),
      updatedAt: inHours(-5 * 24),
    },
    {
      id: 'ref-sent-declined',
      status: 'declined',
      targetDoctorId: doctors[1].id,
      targetSpecialtyId: SPECIALTIES[0].id,
      targetDoctor: { id: doctors[1].id, fullName: doctors[1].fullName },
      targetSpecialty: SPECIALTIES[0],
      referringDoctorNotifiedAt: null,
      loopFlaggedAt: null,
      loopFlagReason: null,
      noShowCount: 0,
      expiredAt: null,
      expiredReason: null,
      resultingAppointmentId: null,
      createdAt: inHours(-8 * 24),
      updatedAt: inHours(-8 * 24),
    },
    {
      id: 'ref-sent-expired-ttl',
      status: 'expired',
      targetDoctorId: doctors[5].id,
      targetSpecialtyId: SPECIALTIES[5].id,
      targetDoctor: { id: doctors[5].id, fullName: doctors[5].fullName },
      targetSpecialty: SPECIALTIES[5],
      referringDoctorNotifiedAt: null,
      loopFlaggedAt: null,
      loopFlagReason: null,
      noShowCount: 0,
      expiredAt: inHours(-11 * 24),
      expiredReason: 'ttl',
      resultingAppointmentId: null,
      createdAt: inHours(-12 * 24),
      updatedAt: inHours(-11 * 24),
    },
    {
      id: 'ref-sent-cancelled',
      status: 'cancelled',
      targetDoctorId: doctors[2].id,
      targetSpecialtyId: SPECIALTIES[2].id,
      targetDoctor: { id: doctors[2].id, fullName: doctors[2].fullName },
      targetSpecialty: SPECIALTIES[2],
      referringDoctorNotifiedAt: null,
      loopFlaggedAt: null,
      loopFlagReason: null,
      noShowCount: 0,
      expiredAt: null,
      expiredReason: null,
      resultingAppointmentId: null,
      createdAt: inHours(-14 * 24),
      updatedAt: inHours(-13 * 24),
    },
  ];

  // Fulfilment disputes (issue #76). Every row is fake; the amounts match the
  // escrowed intents above so the detail's payment panel links somewhere real.
  const disputes: FulfillmentDispute[] = [
    {
      id: 'dsp-demo-1',
      status: 'open',
      orderId: 'ord-demo-rx-1',
      orderType: 'prescription',
      itemName: 'Demo Amoxicillin 500mg (fake)',
      patientName: 'Pat Placeholder',
      facility: { id: FACILITY_ID, name: 'Demo Pharmacy (fake)' },
      amountStroops: '500000000',
      asset: 'XLM',
      reason: 'not_received',
      openedAt: '2026-10-14T08:15:00.000Z',
      updatedAt: '2026-10-15T10:20:00.000Z',
      patientReport: {
        reason: 'not_received',
        description:
          'The pharmacy marked this fulfilled six days ago, but nothing was delivered and the courier has no record of it. I paid for next-day delivery.',
        submittedAt: '2026-10-14T08:15:00.000Z',
        submittedBy: 'Pat Placeholder',
      },
      facilityProof: {
        reference: 'DR-2041 (fake)',
        note: 'Dispensed to a courier and signed out at the counter. Courier reference CD-7781 (fake).',
        submittedAt: '2026-10-15T10:20:00.000Z',
        submittedBy: 'Mo Example (fake)',
        attachments: [
          {
            id: 'att-demo-1',
            filename: 'dispensing-record-demo.pdf',
            contentType: 'application/pdf',
            sizeBytes: 184_320,
            kind: 'dispensing_record',
            uploadedAt: '2026-10-15T10:18:00.000Z',
            uploadedBy: 'Mo Example (fake)',
          },
        ],
      },
      payment: { intentId: 'pin-dispute-demo-1', status: 'escrowed', escrowId: 'esc-dispute-demo-1 (fake)' },
      timeline: [
        {
          id: 'tl-demo-1-1',
          at: '2026-10-14T08:15:00.000Z',
          actorRole: 'patient',
          actorName: 'Pat Placeholder',
          kind: 'opened',
          summary: 'Dispute opened: order not received.',
        },
        {
          id: 'tl-demo-1-2',
          at: '2026-10-14T08:15:00.000Z',
          actorRole: 'system',
          actorName: 'docforum-core',
          kind: 'payment',
          summary: '50.00 XLM remains held in escrow while the dispute is open.',
        },
        {
          id: 'tl-demo-1-3',
          at: '2026-10-15T10:20:00.000Z',
          actorRole: 'facility',
          actorName: 'Mo Example (fake)',
          kind: 'proof_submitted',
          summary: 'Facility submitted dispensing record DR-2041 (fake) with one attachment.',
        },
      ],
      resolvedAt: null,
      resolution: null,
      resolutionNotes: null,
      resolvedBy: null,
    },
    {
      id: 'dsp-demo-2',
      status: 'open',
      orderId: 'ord-demo-lab-1',
      orderType: 'lab_order',
      itemName: 'Demo blood panel (fake)',
      patientName: 'Sam Example',
      facility: { id: FACILITY_ID, name: 'Demo Pharmacy (fake)' },
      amountStroops: '250000000',
      asset: 'XLM',
      reason: 'incomplete',
      openedAt: '2026-10-18T11:30:00.000Z',
      updatedAt: '2026-10-18T11:30:00.000Z',
      patientReport: {
        reason: 'incomplete',
        description:
          'Only one of the three tests on the order was collected. The other two were marked complete anyway and I was still charged for the full panel.',
        submittedAt: '2026-10-18T11:30:00.000Z',
        submittedBy: 'Sam Example',
      },
      facilityProof: null,
      payment: { intentId: 'pin-dispute-demo-2', status: 'escrowed', escrowId: 'esc-dispute-demo-2 (fake)' },
      timeline: [
        {
          id: 'tl-demo-2-1',
          at: '2026-10-18T11:30:00.000Z',
          actorRole: 'patient',
          actorName: 'Sam Example',
          kind: 'opened',
          summary: 'Dispute opened: incomplete order.',
        },
        {
          id: 'tl-demo-2-2',
          at: '2026-10-18T11:30:00.000Z',
          actorRole: 'system',
          actorName: 'docforum-core',
          kind: 'payment',
          summary: '25.00 XLM remains held in escrow while the dispute is open.',
        },
      ],
      resolvedAt: null,
      resolution: null,
      resolutionNotes: null,
      resolvedBy: null,
    },
    {
      id: 'dsp-demo-3',
      status: 'open',
      orderId: 'ord-demo-rx-2',
      orderType: 'prescription',
      itemName: 'Demo Metformin 850mg (fake)',
      patientName: 'Quinn Example',
      facility: { id: FACILITY_ID, name: 'Demo Pharmacy (fake)' },
      amountStroops: '750000000',
      asset: 'XLM',
      reason: 'damaged',
      openedAt: '2026-10-19T15:40:00.000Z',
      updatedAt: '2026-10-20T07:05:00.000Z',
      patientReport: {
        reason: 'damaged',
        description:
          'The sealed box arrived crushed and two blister packs were open. I did not take any of it and want a refund rather than a replacement.',
        submittedAt: '2026-10-19T15:40:00.000Z',
        submittedBy: 'Quinn Example',
      },
      facilityProof: {
        reference: 'DR-2099 (fake)',
        note: 'Packed intact and photographed before handover. See the sealed-box photo.',
        submittedAt: '2026-10-20T07:05:00.000Z',
        submittedBy: 'Mo Example (fake)',
        attachments: [
          {
            id: 'att-demo-2',
            filename: 'sealed-box-before-handover-demo.jpg',
            contentType: 'image/jpeg',
            sizeBytes: 2_411_724,
            kind: 'photo',
            uploadedAt: '2026-10-20T07:02:00.000Z',
            uploadedBy: 'Mo Example (fake)',
          },
          {
            id: 'att-demo-3',
            filename: 'courier-handover-demo.pdf',
            contentType: 'application/pdf',
            sizeBytes: 96_256,
            kind: 'dispensing_record',
            uploadedAt: '2026-10-20T07:04:00.000Z',
            uploadedBy: 'Mo Example (fake)',
          },
        ],
      },
      payment: { intentId: 'pin-dispute-demo-3', status: 'escrowed', escrowId: 'esc-dispute-demo-3 (fake)' },
      timeline: [
        {
          id: 'tl-demo-3-1',
          at: '2026-10-19T15:40:00.000Z',
          actorRole: 'patient',
          actorName: 'Quinn Example',
          kind: 'opened',
          summary: 'Dispute opened: damaged on arrival.',
        },
        {
          id: 'tl-demo-3-2',
          at: '2026-10-19T15:40:00.000Z',
          actorRole: 'system',
          actorName: 'docforum-core',
          kind: 'payment',
          summary: '75.00 XLM remains held in escrow while the dispute is open.',
        },
        {
          id: 'tl-demo-3-3',
          at: '2026-10-20T07:05:00.000Z',
          actorRole: 'facility',
          actorName: 'Mo Example (fake)',
          kind: 'proof_submitted',
          summary: 'Facility submitted dispensing record DR-2099 (fake) with two attachments.',
        },
      ],
      resolvedAt: null,
      resolution: null,
      resolutionNotes: null,
      resolvedBy: null,
    },
  ];

  // Issue #527 — the demo patient's referrals, one per outcome the detail page
  // explains: waiting, accepted with a booked visit, expired, and withdrawn.
  const patientReferral = (
    id: string,
    overrides: Partial<PatientReferral>,
  ): PatientReferral => ({
    id,
    sourceConsultationId: 'con-demo-1',
    referringDoctorId: DOCTOR_PROFILE_ID,
    targetSpecialtyId: SPECIALTIES[0].id,
    targetDoctorId: doctors[0].id,
    parentReferralId: null,
    status: 'pending',
    resultingAppointmentId: null,
    createdAt: inHours(-24 * 10),
    updatedAt: inHours(-24 * 10),
    targetSpecialty: SPECIALTIES[0],
    referringDoctor: { id: DOCTOR_PROFILE_ID, fullName: 'Dr. Demo Doctor (fake)' },
    targetDoctor: { id: doctors[0].id, fullName: doctors[0].fullName },
    appointment: null,
    referralNote: 'Recurring rash on both forearms; please assess (fake).',
    expiredAt: null,
    expiredReason: null,
    cancelledReason: null,
    ...overrides,
  });
  const patientReferrals: PatientReferral[] = [
    patientReferral('ref-pat-pending', { createdAt: inHours(-20), updatedAt: inHours(-20) }),
    patientReferral('ref-pat-accepted', {
      status: 'accepted',
      resultingAppointmentId: 'apt-demo-1',
      appointment: {
        id: 'apt-demo-1',
        startsAt: '2026-10-18T08:00:00.000Z',
        endsAt: '2026-10-18T08:30:00.000Z',
        doctorName: doctors[0].fullName,
        status: 'completed',
        requiresIntake: false,
      },
    }),
    patientReferral('ref-pat-expired', {
      status: 'expired',
      targetSpecialtyId: SPECIALTIES[2].id,
      targetSpecialty: SPECIALTIES[2],
      targetDoctorId: null,
      targetDoctor: null,
      createdAt: inHours(-24 * 45),
      updatedAt: inHours(-24 * 15),
      expiredAt: inHours(-24 * 15),
      expiredReason: 'No appointment was booked within 30 days of the referral (fake).',
    }),
    patientReferral('ref-pat-withdrawn', {
      status: 'cancelled',
      targetSpecialtyId: SPECIALTIES[5].id,
      targetSpecialty: SPECIALTIES[5],
      targetDoctorId: null,
      targetDoctor: null,
      cancelledReason:
        'Your headaches settled after the medication change, so a neurology visit is no longer needed (fake).',
    }),
    // A second pending referral from the same visit, so dev:mock shows one
    // consultation with several referrals grouped together (#498).
    patientReferral('ref-pat-pending-2', {
      targetSpecialtyId: SPECIALTIES[2].id,
      targetSpecialty: SPECIALTIES[2],
      targetDoctorId: doctors[0].id,
      targetDoctor: { id: doctors[0].id, fullName: doctors[0].fullName },
      referralNote: 'Also check the palpitations mentioned in the same visit (fake).',
      createdAt: inHours(-19),
      updatedAt: inHours(-19),
    }),
    // The demo dependent's own pending referral (guardian acting-for flow,
    // #498). The mock treats `ref-dep-*` rows as belonging to the dependent.
    patientReferral('ref-dep-pending', {
      sourceConsultationId: 'con-demo-dependent',
      targetSpecialtyId: SPECIALTIES[1].id,
      targetSpecialty: SPECIALTIES[1],
      targetDoctorId: doctors[0].id,
      targetDoctor: { id: doctors[0].id, fullName: doctors[0].fullName },
      referralNote: 'Dependent referral for the guardian to answer (fake).',
      createdAt: inHours(-12),
      updatedAt: inHours(-12),
    }),
    // A specialty-only referral with no target doctor yet (#498): the UI must
    // say a specialist is being found instead of showing an empty picker.
    patientReferral('ref-pat-awaiting-specialist', {
      sourceConsultationId: 'con-demo-awaiting',
      targetSpecialtyId: SPECIALTIES[4].id,
      targetSpecialty: SPECIALTIES[4],
      targetDoctorId: null,
      targetDoctor: null,
      referralNote: 'Paediatrics referral while a specialist is being matched (fake).',
      createdAt: inHours(-6),
      updatedAt: inHours(-6),
    }),
  ];

  // Issue #64 — the verification review queue: two waiting applications
  // (different ages and document counts), one with no documents at all, and
  // one already decided so the detail page has history to show. All fake
  // personas on the example.test domain.
  const verifications: MockVerification[] = [
    {
      doctorProfileId: 'vrf-demo-1',
      userId: 'usr-vrf-demo-1',
      fullName: 'Dr Ada Example (fake)',
      email: 'ada.doctor@example.test',
      specialties: ['Cardiology'],
      submittedAt: '2026-10-12T09:00:00.000Z',
      createdAt: '2026-10-12T09:00:00.000Z',
      updatedAt: '2026-10-12T09:00:00.000Z',
      verificationStatus: 'pending',
      documents: [
        {
          id: 'doc-demo-1',
          fileName: 'medical-license-ada.pdf',
          contentType: 'application/pdf',
          sizeBytes: 245_760,
          uploadedAt: '2026-10-12T09:03:00.000Z',
        },
        {
          id: 'doc-demo-2',
          fileName: 'board-certification-ada.jpg',
          contentType: 'image/jpeg',
          sizeBytes: 1_843_200,
          uploadedAt: '2026-10-12T09:04:00.000Z',
        },
      ],
    },
    {
      doctorProfileId: 'vrf-demo-2',
      userId: 'usr-vrf-demo-2',
      fullName: 'Dr Bek Example (fake)',
      email: 'bek.doctor@example.test',
      specialties: ['Dermatology', 'General practice'],
      submittedAt: '2026-10-18T14:30:00.000Z',
      createdAt: '2026-10-18T14:30:00.000Z',
      updatedAt: '2026-10-18T14:30:00.000Z',
      verificationStatus: 'pending',
      documents: [
        {
          id: 'doc-demo-3',
          fileName: 'medical-license-bek.pdf',
          contentType: 'application/pdf',
          sizeBytes: 312_320,
          uploadedAt: '2026-10-18T14:35:00.000Z',
        },
      ],
    },
    {
      doctorProfileId: 'vrf-demo-3',
      userId: 'usr-vrf-demo-3',
      fullName: 'Dr Cy Example (fake)',
      email: 'cy.doctor@example.test',
      specialties: [],
      submittedAt: '2026-10-19T10:15:00.000Z',
      createdAt: '2026-10-19T10:15:00.000Z',
      updatedAt: '2026-10-19T10:15:00.000Z',
      verificationStatus: 'pending',
      documents: [],
    },
    {
      doctorProfileId: 'vrf-demo-4',
      userId: 'usr-vrf-demo-4',
      fullName: 'Dr Dee Example (fake)',
      email: 'dee.doctor@example.test',
      specialties: ['Paediatrics'],
      submittedAt: '2026-10-01T08:00:00.000Z',
      createdAt: '2026-10-01T08:00:00.000Z',
      updatedAt: '2026-10-05T11:00:00.000Z',
      verificationStatus: 'verified',
      documents: [
        {
          id: 'doc-demo-4',
          fileName: 'medical-license-dee.pdf',
          contentType: 'application/pdf',
          sizeBytes: 198_656,
          uploadedAt: '2026-10-01T08:02:00.000Z',
        },
      ],
    },
  ];

  // Issue #64 reads decision history from the real audit trail contract
  // (#43); these seed the decided doctor's flip plus one unrelated event so
  // the audit page has something to show too.
  const auditEvents: AuditEvent[] = [
    {
      id: 'aud-demo-1',
      actorUserId: ADMIN_USER.id,
      actorRole: 'admin',
      entityType: 'DoctorProfile',
      entityId: 'vrf-demo-4',
      action: 'doctor.verification_status_changed',
      fromState: 'pending',
      toState: 'verified',
      requestId: null,
      metadata: null,
      createdAt: '2026-10-05T11:00:00.000Z',
    },
    {
      id: 'aud-demo-2',
      actorUserId: ADMIN_USER.id,
      actorRole: 'admin',
      entityType: 'PaymentIntent',
      entityId: 'pin-demo-1',
      action: 'payment_intent.funded',
      fromState: 'created',
      toState: 'escrowed',
      requestId: null,
      metadata: null,
      createdAt: '2026-10-17T10:05:00.000Z',
    },
  ];

  const closures: Closure[] = [
    {
      id: 'clo-holiday-new-year',
      name: 'New Year Holiday',
      description: 'Year-end holiday closure (fake)',
      status: 'active',
      allDay: true,
      start: '2026-12-24T00:00:00.000Z',
      end: '2026-12-26T23:59:59.999Z',
      facilityId: null, // platform-wide
      createdAt: '2026-10-18T09:00:00.000Z',
      updatedAt: '2026-10-18T09:00:00.000Z',
    },
    {
      id: 'clo-maintenance-pharmacy',
      name: 'Pharmacy Maintenance',
      description: 'Quarterly equipment maintenance (fake)',
      status: 'active',
      allDay: false,
      start: '2026-11-01T09:00:00.000Z',
      end: '2026-11-01T17:00:00.000Z',
      facilityId: FACILITY_ID, // scoped to the demo pharmacy
      createdAt: '2026-10-18T09:00:00.000Z',
      updatedAt: '2026-10-18T09:00:00.000Z',
    },
  ];

  // Per-specialty claims (issue #65) — deliberately fake pairs: a GP
  // claiming cardiology is exactly the PRD §8.1.5 failure this queue exists
  // to catch. `status: 'pending'` rows are the ones the queue serves.
  // Ages are relative to seed time so the age filter stays deterministic.
  const claimedAt = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  const CARDIO_CLAIMED_AT = claimedAt(4 * 24); // 4 days — old enough for the 72h filter, not 168h
  const NEURO_CLAIMED_AT = claimedAt(6); // today
  const DERM_CLAIMED_AT = claimedAt(10 * 24); // 10 days — survives the 168h filter
  const specialtyClaims: SpecialtyClaim[] = [
    {
      id: 'dsc-demo-1',
      doctorId: 'prf-doctor-demo',
      doctor: { id: 'prf-doctor-demo', fullName: 'Dr. Demo Doctor (fake)' },
      specialtyId: 'spec-cardiology',
      specialty: { id: 'spec-cardiology', name: 'Cardiology', slug: 'cardiology' },
      status: 'pending',
      credential: {
        id: 'crd-demo-1',
        fileName: 'cardiology-certificate-demo.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 245_760,
        uploadedAt: CARDIO_CLAIMED_AT,
      },
      rejectionReason: null,
      reviewedById: null,
      reviewedByName: null,
      reviewedAt: null,
      createdAt: CARDIO_CLAIMED_AT,
      updatedAt: CARDIO_CLAIMED_AT,
    },
    {
      id: 'dsc-demo-2',
      doctorId: 'prf-doctor-demo',
      doctor: { id: 'prf-doctor-demo', fullName: 'Dr. Demo Doctor (fake)' },
      specialtyId: 'spec-neurology',
      specialty: { id: 'spec-neurology', name: 'Neurology', slug: 'neurology' },
      status: 'pending',
      // No credential attached — the UI must flag the judgement call.
      credential: null,
      rejectionReason: null,
      reviewedById: null,
      reviewedByName: null,
      reviewedAt: null,
      createdAt: NEURO_CLAIMED_AT,
      updatedAt: NEURO_CLAIMED_AT,
    },
    {
      id: 'dsc-demo-3',
      doctorId: 'prf-doctor-2',
      doctor: { id: 'prf-doctor-2', fullName: 'Dr. Placeholder Example (fake)' },
      specialtyId: 'spec-dermatology',
      specialty: { id: 'spec-dermatology', name: 'Dermatology', slug: 'dermatology' },
      status: 'pending',
      credential: {
        id: 'crd-demo-3',
        fileName: 'derm-portfolio-demo.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 1_843_200,
        uploadedAt: DERM_CLAIMED_AT,
      },
      rejectionReason: null,
      reviewedById: null,
      reviewedByName: null,
      reviewedAt: null,
      createdAt: DERM_CLAIMED_AT,
      updatedAt: DERM_CLAIMED_AT,
    },
  ];

  const loginAttempts: MockLoginAttempt[] = [
    {
      email: 'locked.out@example.test',
      ip: '203.0.113.10',
      count: 5,
      firstFailedAt: '2026-10-18T08:00:00.000Z',
      lockedUntil: '2026-10-18T08:15:00.000Z',
    },
    {
      email: 'pat.placeholder@example.test',
      ip: null,
      count: 3,
      firstFailedAt: '2026-10-18T09:00:00.000Z',
      lockedUntil: '2026-10-18T09:15:00.000Z',
    },
  ];

  // --- Patient appointments, cancellation policy and lab results (issues
  // #15 and #24) ---------------------------------------------------------
  const slotAt = (startOffsetMs: number, endOffsetMs: number): PatientAppointment['availabilitySlot'] => ({
    id: `slot-${startOffsetMs}`,
    doctorProfileId: DOCTOR_PROFILE_ID,
    status: 'booked',
    startTime: new Date(Date.now() + startOffsetMs).toISOString(),
    endTime: new Date(Date.now() + endOffsetMs).toISOString(),
    createdAt: '2026-10-01T09:00:00.000Z',
    updatedAt: '2026-10-01T09:00:00.000Z',
  });

  const patientAppointments: PatientAppointment[] = [
    {
      id: 'apt-pat-upcoming',
      patientProfileId: PATIENT_PROFILE_ID,
      doctorProfileId: DOCTOR_PROFILE_ID,
      availabilitySlotId: 'slot-upcoming',
      status: 'scheduled',
      // Referral-origin on purpose: the cancel dialog must explain the
      // referral consequence, not only the slot.
      origin: 'referral',
      availabilitySlot: {
        ...slotAt(3 * 86_400_000, 3 * 86_400_000 + 30 * 60_000),
        id: 'slot-upcoming',
      },
      intake: null,
      createdAt: '2026-10-01T09:00:00.000Z',
      updatedAt: '2026-10-01T09:00:00.000Z',
    },
    {
      id: 'apt-pat-soon',
      patientProfileId: PATIENT_PROFILE_ID,
      doctorProfileId: DOCTOR_PROFILE_ID,
      availabilitySlotId: 'slot-soon',
      status: 'scheduled',
      origin: 'direct_booking',
      availabilitySlot: { ...slotAt(45 * 60_000, 75 * 60_000), id: 'slot-soon' },
      intake: null,
      createdAt: '2026-10-01T10:00:00.000Z',
      updatedAt: '2026-10-01T10:00:00.000Z',
    },
    {
      id: 'apt-pat-done',
      patientProfileId: PATIENT_PROFILE_ID,
      doctorProfileId: DOCTOR_PROFILE_ID,
      availabilitySlotId: 'slot-done',
      status: 'completed',
      origin: 'direct_booking',
      availabilitySlot: {
        ...slotAt(-5 * 86_400_000, -5 * 86_400_000 + 30 * 60_000),
        id: 'slot-done',
      },
      intake: null,
      createdAt: '2026-09-20T09:00:00.000Z',
      updatedAt: '2026-09-20T09:00:00.000Z',
    },
  ];

  const cancellationPolicies: Record<string, CancellationPolicy> = Object.fromEntries(
    patientAppointments.map((appointment) => [
      appointment.id,
      {
        lateCancellationCutoffMinutes: 120,
        releaseSlotBeforeCutoff: true,
        // Late cancels still free the chair, but are recorded against the
        // patient — the honest combination the dialog has to explain.
        releaseSlotAfterCutoff: true,
        recordLateCancellation: true,
        referralHandling: 'returns_to_referral_queue' as const,
      },
    ]),
  );

  const labResults: LabResultDetail[] = [
    {
      id: 'lab-res-normal',
      orderId: 'ord-lab-demo-1',
      testName: 'Full blood count (FBC)',
      facilityName: 'Demo Diagnostics (fake)',
      resultedAt: '2026-10-16T14:20:00.000Z',
      status: 'available',
      flag: 'normal',
      summary: 'All measured values are within the usual range for your age.',
      requiresDoctorReview: false,
      patientProfileId: PATIENT_PROFILE_ID,
      doctorName: 'Dr. Demo Placeholder',
      orderedAt: '2026-10-14T09:00:00.000Z',
      values: [
        { name: 'Haemoglobin', value: '142', unit: 'g/L', referenceRange: '120–160', flag: 'normal' },
        { name: 'White cells', value: '6.2', unit: '×10⁹/L', referenceRange: '4.0–11.0', flag: 'normal' },
      ],
      acknowledgement: { status: 'not_required' },
      file: {
        kind: 'pdf',
        fileName: 'fbc-result.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 48_000,
        contentPath: '/mock/lab-results/lab-res-normal/file',
      },
    },
    {
      id: 'lab-res-abnormal',
      orderId: 'ord-lab-demo-1',
      testName: 'Full blood count (FBC)',
      facilityName: 'Demo Diagnostics (fake)',
      resultedAt: '2026-10-17T10:05:00.000Z',
      status: 'available',
      flag: 'abnormal',
      summary: 'One value is outside the usual range. Your doctor has been notified.',
      requiresDoctorReview: true,
      patientProfileId: PATIENT_PROFILE_ID,
      doctorName: 'Dr. Demo Placeholder',
      orderedAt: '2026-10-14T09:00:00.000Z',
      values: [
        { name: 'Haemoglobin', value: '98', unit: 'g/L', referenceRange: '120–160', flag: 'abnormal' },
      ],
      acknowledgement: {
        status: 'pending',
        nextStep: 'Your doctor has been notified and will contact you about this result.',
      },
      file: {
        kind: 'image',
        fileName: 'fbc-result.png',
        mimeType: 'image/png',
        sizeBytes: 84_000,
        contentPath: '/mock/lab-results/lab-res-abnormal/file',
      },
    },
    {
      id: 'lab-res-critical',
      orderId: 'ord-lab-demo-2',
      testName: 'Potassium',
      facilityName: 'Demo Diagnostics (fake)',
      resultedAt: '2026-10-18T08:40:00.000Z',
      status: 'reviewed',
      flag: 'critical',
      summary: 'A value needs prompt attention. Your doctor has reviewed it and been in touch.',
      requiresDoctorReview: true,
      patientProfileId: PATIENT_PROFILE_ID,
      doctorName: 'Dr. Demo Placeholder',
      orderedAt: '2026-10-17T08:00:00.000Z',
      values: [
        { name: 'Potassium', value: '6.4', unit: 'mmol/L', referenceRange: '3.5–5.1', flag: 'critical' },
      ],
      acknowledgement: {
        status: 'acknowledged',
        acknowledgedAt: '2026-10-18T08:52:00.000Z',
        acknowledgedBy: 'Dr. Demo Placeholder',
        nextStep: 'Your doctor reviewed this result and arranged a follow-up call.',
      },
      file: {
        kind: 'pdf',
        fileName: 'potassium-result.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 31_000,
        contentPath: '/mock/lab-results/lab-res-critical/file',
      },
    },
    {
      id: 'lab-res-held',
      orderId: 'ord-lab-demo-3',
      testName: 'Thyroid function',
      facilityName: 'Demo Diagnostics (fake)',
      resultedAt: '2026-10-18T11:15:00.000Z',
      status: 'held',
      flag: 'critical',
      summary: 'Your doctor is reviewing this result before it is released to you.',
      requiresDoctorReview: true,
      patientProfileId: PATIENT_PROFILE_ID,
      doctorName: 'Dr. Demo Placeholder',
      orderedAt: '2026-10-16T09:00:00.000Z',
      values: [],
      acknowledgement: { status: 'pending' },
      file: null,
    },
  ];

  // --- Admin user management (issue #70) ------------------------------------
  const adminUser = (
    row: Pick<AdminUser, 'id' | 'email' | 'role' | 'createdAt'> & Partial<AdminUser>,
  ): AdminUser => ({
    locale: 'en',
    emailVerifiedAt: row.createdAt,
    deactivatedAt: null,
    deletedAt: null,
    deleted: false,
    updatedAt: row.createdAt,
    ...row,
  });

  const adminUsers: AdminUser[] = [
    adminUser({
      id: 'usr-admin-demo',
      email: ADMIN_USER.email,
      role: 'admin',
      createdAt: '2026-01-08T09:00:00.000Z',
    }),
    adminUser({
      id: 'usr-admin-demo-2',
      email: 'second.admin@example.test',
      role: 'admin',
      createdAt: '2026-02-11T09:00:00.000Z',
    }),
    adminUser({
      id: DOCTOR_USER.id,
      email: DOCTOR_USER.email,
      role: 'doctor',
      createdAt: '2026-01-06T09:00:00.000Z',
    }),
    adminUser({
      id: PATIENT_USER.id,
      email: PATIENT_USER.email,
      role: 'patient',
      createdAt: '2026-01-05T09:00:00.000Z',
    }),
    adminUser({
      id: 'usr-departed-demo',
      email: 'departed.staff@example.test',
      role: 'facility',
      createdAt: '2026-03-02T09:00:00.000Z',
      deactivatedAt: '2026-09-02T09:30:00.000Z',
    }),
    adminUser({
      id: 'usr-deleted-demo',
      email: null,
      role: 'patient',
      createdAt: '2026-04-20T09:00:00.000Z',
      deletedAt: '2026-10-01T09:00:00.000Z',
      deleted: true,
    }),
    // Enough rows to page forward and back at 10 per page (issue #424).
    ...Array.from({ length: 18 }, (_, index) => {
      const number = String(index + 1).padStart(2, '0');
      return adminUser({
        id: `usr-directory-${number}`,
        email: `directory.patient${number}@example.test`,
        role: 'patient',
        createdAt: `2026-05-${number}T09:00:00.000Z`,
        emailVerifiedAt: index % 4 === 0 ? null : `2026-05-${number}T10:00:00.000Z`,
      });
    }),
  ];

  // Relative to now, so "pending" stays pending however old the fixtures get.
  const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
  const adminInvite = (
    row: Pick<AdminInvite, 'id' | 'email' | 'createdAt' | 'expiresAt'> & Partial<AdminInvite>,
  ): AdminInvite => ({
    status: 'pending',
    consumedAt: null,
    revokedAt: null,
    invitedByUserId: 'usr-admin-demo',
    ...row,
  });

  const adminInvites: AdminInvite[] = [
    adminInvite({
      id: 'inv-admin-demo-1',
      email: 'new.admin@example.test',
      createdAt: daysFromNow(-1),
      expiresAt: daysFromNow(6),
    }),
    // Two pages of pending invites (issue #425).
    ...Array.from({ length: 11 }, (_, index) => {
      const number = String(index + 1).padStart(2, '0');
      return adminInvite({
        id: `inv-admin-pending-${number}`,
        email: `invited.admin${number}@example.test`,
        createdAt: daysFromNow(-2 - index / 4),
        expiresAt: daysFromNow(5 - index / 4),
      });
    }),
    adminInvite({
      id: 'inv-admin-redeemed',
      email: 'second.admin@example.test',
      createdAt: daysFromNow(-40),
      expiresAt: daysFromNow(-33),
      consumedAt: daysFromNow(-38),
    }),
    adminInvite({
      id: 'inv-admin-expired',
      email: 'missed.invite@example.test',
      createdAt: daysFromNow(-20),
      expiresAt: daysFromNow(-13),
    }),
    adminInvite({
      id: 'inv-admin-revoked',
      email: 'wrong.address@example.test',
      createdAt: daysFromNow(-10),
      expiresAt: daysFromNow(-3),
      revokedAt: daysFromNow(-9),
    }),
  ];

  // --- Admin operations overview (issue #68) --------------------------------
  const operationsOverview: OperationsOverview = {
    generatedAt: new Date().toISOString(),
    queues: [
      {
        key: 'verifications',
        label: 'Doctor verifications',
        count: 3,
        oldestAt: '2026-11-16T09:00:00.000Z',
        href: '/admin/verifications',
        available: true,
      },
      {
        key: 'stuck_referrals',
        label: 'Stuck referrals',
        count: 2,
        oldestAt: '2026-11-15T13:00:00.000Z',
        href: '/admin/referrals',
        available: true,
      },
      {
        key: 'unrouted_orders',
        label: 'Orders awaiting a facility',
        count: 0,
        oldestAt: null,
        href: '/admin/audit?entityType=Order',
        available: true,
      },
      {
        key: 'stuck_payments',
        label: 'Stuck payments',
        count: 1,
        oldestAt: '2026-11-18T18:00:00.000Z',
        href: '/admin/payments/console',
        available: true,
      },
      {
        key: 'failed_jobs',
        label: 'Failed background jobs',
        count: 4,
        oldestAt: '2026-11-19T05:00:00.000Z',
        href: '/admin/system',
        available: true,
      },
      {
        key: 'disputes',
        label: 'Fulfilment disputes',
        count: 0,
        oldestAt: null,
        href: '/admin/disputes',
        available: false,
        detail: 'The disputes service is not reporting right now.',
      },
    ],
  };

  const notificationPreferences: Record<Role, NotificationPreferences> = {
    patient: defaultPreferencesForRole('patient'),
    doctor: defaultPreferencesForRole('doctor'),
    facility: defaultPreferencesForRole('facility'),
    admin: defaultPreferencesForRole('admin'),
  };

  // Issue #267: the signed-in doctor, verified so order issuance is allowed.
  // Tests flip `verificationStatus` to 'pending' to exercise the 403 gate.
  const doctorProfile: MyDoctorProfile = {
    id: DOCTOR_PROFILE_ID,
    userId: DOCTOR_USER.id,
    fullName: 'Dr. Demo Doctor (fake)',
    verificationStatus: 'verified',
    timeZone: 'Europe/London',
    version: 1,
    // One assignment per state the picker shows (issue #417): verified,
    // rejected, and verified under a specialty since retired from the catalog.
    specialties: [
      {
        specialty: { ...SPECIALTIES[2], isRetired: false },
        verificationStatus: 'verified',
        rejectionReason: null,
        reviewDate: '2026-02-01T09:00:00.000Z',
      },
      {
        specialty: { ...SPECIALTIES[0], isRetired: false },
        verificationStatus: 'rejected',
        rejectionReason: 'The certificate names a different specialty (fake).',
        reviewDate: '2026-02-02T09:00:00.000Z',
      },
      {
        specialty: { id: 'spc-homeopathy', name: 'Homeopathy', slug: 'homeopathy', isRetired: true },
        verificationStatus: 'verified',
        rejectionReason: null,
        reviewDate: '2026-02-01T09:00:00.000Z',
      },
    ],
    createdAt: '2026-01-06T09:00:00.000Z',
    updatedAt: '2026-01-06T09:00:00.000Z',
  };

  const adminSpecialties: AdminSpecialty[] = SPECIALTIES.map((specialty) => ({
    id: specialty.id,
    name: specialty.name,
    slug: specialty.slug,
    description: null,
    active: true,
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
  }));
  const adminSymptoms: AdminSymptom[] = SYMPTOM_VOCABULARY.map((symptom) => ({
    id: `sym-${symptom.slug}`,
    name: symptom.term,
    slug: symptom.slug,
    active: true,
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: '2026-01-01T09:00:00.000Z',
  }));
  const symptomSpecialtyWeights: Record<string, Array<{ specialtyId: string; weight: number }>> =
    Object.fromEntries(
      SYMPTOM_VOCABULARY.map((symptom) => [
        `sym-${symptom.slug}`,
        symptom.specialtyIds.map((specialtyId, index) => ({ specialtyId, weight: index === 0 ? 5 : 3 })),
      ]),
    );

  const adminSeed = createAdminSeed();
  return {
    dependents,
    healthEntries,
    dataExport,
    careThreads,
    appointments,
    intakeForms,
    intakeRecords,
    runningDelay,
    messageThreads,
    notifications,
    consultationNotes,
    consultationRecords: [],
    consultationReferrals: [],
    consultationOrders: [],
    followUps,
    insights,
    facilityInsights,
    facilities,
    facilitySettings,
    catalogItems,
    facilityPrices,
    facilityMembers,
    facilityInvites,
    fulfillmentQueue,
    apiKeys,
    webhookEndpoints,
    webhookDeliveries,
    patientOrders,
    patientAppointments,
    cancellationPolicies,
    labResults,
    adminUsers,
    adminInvites,
    operationsOverview,
    orders,
    orderFacilities,
    walletLink,
    onboarding: {
      // Server-computed in the real API; the demo personas have already
      // finished two of three steps so the partial state is visible.
      patient: {
        profileComplete: true,
        healthProfileComplete: true,
        firstSearchComplete: false,
      },
      doctor: {
        documentsComplete: true,
        specialtiesComplete: true,
        availabilityComplete: false,
      },
    },
    paymentIntents,
    emailVerification: { usedTokens: new Set(), verifiedAt: new Map() },
    loginAttempts,
    disputes,
    consultationAddenda,
    doctorSchedule: createDoctorSchedule(),
    doctorConsultations: createDoctorConsultations(),
    patientProfile: {
      id: PATIENT_PROFILE_ID,
      userId: PATIENT_USER.id,
      fullName: 'Pat Placeholder (fake)',
      dateOfBirth: '1990-01-01T00:00:00.000Z',
      version: 1,
    },
    doctorProfile,
    consultations: [],
    prescriptions: [],
    labOrders: [],
    specialties: SPECIALTIES.map((specialty) => ({ ...specialty })),
    doctors,
    sentReferrals,
    patientReferrals,
    symptoms: SYMPTOM_VOCABULARY.map((symptom) => ({ ...symptom })),
    verifications,
    specialtyClaims,
    adminSpecialties,
    adminSymptoms,
    symptomSpecialtyWeights,
    closures,
    notificationPreferences,
    ...adminSeed,
    ...createFacilityExtras(),
    auditEvents: [...adminSeed.auditEvents, ...auditEvents],
  };
}

// --- Invitation redemption (issue #81) --------------------------------------
// One pending invite per demo token; handlers/auth.ts derives the other
// statuses (expired / revoked / accepted) and the 404 from the token.
export const ACCOUNT_INVITE: AccountInvite = {
  id: 'inv-demo-1',
  email: 'new.facility.staff@example.test',
  role: 'facility',
  organisationName: 'Example Lab (fake)',
  organisationType: 'lab',
  invitedBy: 'Fiona Placeholder (fake)',
  status: 'pending',
  invitedAt: '2026-10-17T09:00:00.000Z',
  expiresAt: '2026-10-31T09:00:00.000Z',
};

/** An admin invite so the dev panel can demo the other invited role. */
export const ADMIN_ACCOUNT_INVITE: AccountInvite = {
  ...ACCOUNT_INVITE,
  id: 'inv-demo-admin',
  email: 'new.admin@example.test',
  role: 'admin',
  organisationName: 'DocForum Operations (fake)',
  organisationType: null,
  invitedBy: 'Alda Placeholder (fake)',
};
