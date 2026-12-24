import type { Role } from './core';

// --- Session idle timeout (issue #82) — ASSUMED, not yet in docforum-core --
// Shared clinical devices: the backend is expected to be able to push its
// own per-role idle timeout, which takes precedence over the frontend
// defaults. See ARCHITECTURE_ESSENTIALS.md "Known assumptions — Session
// idle timeout".

export interface SessionTimeoutSettings {
  /** Idle minutes before the session is signed out. */
  idleTimeoutMinutes: number;
  /** Seconds of warning shown before the sign-out. */
  warningSeconds: number;
}

/** Roles a user may self-register as. Facility accounts are admin-invited
 * only (PRD OQ-2) — there is deliberately no self-serve facility signup. */
export type SelfServeRole = Extract<Role, 'patient' | 'doctor'>;

export interface User {
  id: string;
  email: string;
  role: Role;
  /** Locale docforum-core stored at signup (best match from
   * `Accept-Language`) and returns on login/refresh — issue #256. Null or
   * missing for accounts created before core recorded it. */
  locale?: string | null;
  /** When the account's email was verified (issue #388). `null` means core
   * reported it unverified; missing means core didn't say, which is treated
   * as verified so no one is nagged on an older core. */
  emailVerifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export interface PatientProfile {
  id: string;
  userId: string;
  fullName: string;
  /** ISO timestamp at UTC midnight, or null when none was recorded. */
  dateOfBirth?: string | null;
  /** Optimistic-concurrency version; the same number the `ETag` carries. */
  version?: number;
}

/** `PATCH /patients/me`: at least one field, `dateOfBirth` as `YYYY-MM-DD`. */
export interface UpdatePatientProfileInput {
  fullName?: string;
  dateOfBirth?: string;
}

export interface DoctorProfile {
  id: string;
  userId: string;
  fullName: string; // assumed — not yet in schema.prisma
  verificationStatus: VerificationStatus;
}

export type FacilityType = 'lab' | 'pharmacy';

export interface FacilityProfile {
  id: string;
  userId: string;
  name: string; // assumed — not yet in schema.prisma
  type: FacilityType;
}
