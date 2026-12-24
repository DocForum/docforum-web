// Typed query-key factories (issue #122). One module owns every cache key so
// a hook never invents an ad-hoc array and every mutation invalidates a typed
// prefix instead of hoping two strings match.
//
// Conventions (documented in ARCHITECTURE_ESSENTIALS.md → "Query keys &
// cache invalidation"):
//
// - `<resource>.all` is the invalidation root. Deeper, narrower keys are
//   invalidated only when a write provably touches just them (never widen a
//   key "because it's easy" — see the sibling-key rule on the flag keys).
// - Keys for lists the API scopes to a patient profile carry the profileId
//   (the acting-for profile in `useProfileStore`). Switching profile must
//   never surface another profile's cached data.
// - No key may embed a token, expiry, or any other request-scoped value.

import type { AdminInviteStatus, FollowUpStatus, HealthSectionKey } from './types/models';

/** Query freshness policy (#309). A stale query may refetch on mount; an
 * invalidated query refetches regardless of these times. Sign-out clears the
 * client, so session-scoped data never survives an account switch. */
export const STALE_TIME = {
  reference: 60 * 60 * 1_000,
  profile: 2 * 60 * 1_000,
  short: 10 * 1_000,
  live: 0,
} as const;

export const orderKeys = {
  all: ['orders'] as const,
  mine: () => ['orders', 'mine'] as const,
  detail: (orderId: string) => ['orders', 'detail', orderId] as const,
  /** Per-order fulfilment records listing each facility segment (#485). */
  fulfillments: (orderId: string, orderType: string) =>
    ['orders', 'fulfillments', orderId, orderType] as const,
};

/**
 * Appointments. `today()` is the doctor's live view for the dashboard and
 * queue panel; `list(profileId)` is the patient-facing list that issue #3
 * ("my appointments") will read and issue #2 (booking) will invalidate, so
 * its shape is fixed here now rather than invented twice later.
 */
export const appointmentKeys = {
  all: ['appointments'] as const,
  today: () => ['appointments', 'today'] as const,
  /** The patient's own list, scoped by the acting-for profile ID when available.
   *  Falls back to session-scoped `GET /appointments/mine` when no profileId is given. */
  mine: (profileId?: string) => ['appointments', 'mine', profileId] as const,
  /** Every range of the doctor's own schedule (#418). */
  doctorAll: () => ['appointments', 'doctor'] as const,
  /** `GET /appointments/doctor` for `from`–`to`, days in the doctor's zone. */
  doctorRange: (from: string, to: string) => ['appointments', 'doctor', from, to] as const,
  /** The patient's own list: real `GET /appointments/mine`, scoped by the
   *  server from the session — deliberately not profile-scoped here, because
   *  this frontend has no patientProfileId to scope by (documented gap in
   *  `services/appointments-service.ts`). */
  mine: () => ['appointments', 'mine'] as const,
  /** Profile-scoped list, for when a list query takes a profile id (#2/#3). */
  list: (profileId: string) => ['appointments', 'list', profileId] as const,
  detail: (appointmentId: string) => ['appointments', 'detail', appointmentId] as const,
  /** The check-in queue view shown on an appointment page (assumed core#129). */
  queue: (appointmentId: string) => ['appointments', appointmentId, 'queue'] as const,
  /** The cancellation policy the dialog's copy is derived from (issue #15). */
  cancellationPolicy: (appointmentId: string) =>
    ['appointments', appointmentId, 'cancellation-policy'] as const,
};

/** A patient's lab results (issue #24). The list is session-scoped; the detail
 * nests under the same root so a re-read of the list never drops the detail. */
export const labResultKeys = {
  all: ['lab-results'] as const,
  list: () => ['lab-results', 'list'] as const,
  detail: (resultId: string) => ['lab-results', 'detail', resultId] as const,
};

/** Admin user management (issue #70). */
export const adminUserKeys = {
  all: ['admin', 'users'] as const,
  page: (query: unknown) => ['admin', 'users', 'page', query] as const,
  detail: (userId: string) => ['admin', 'users', 'detail', userId] as const,
  /** Root over every status: a revoke moves a row from one list to another. */
  invites: () => ['admin', 'users', 'invites'] as const,
  inviteList: (status: AdminInviteStatus) => ['admin', 'users', 'invites', status] as const,
};

/** Admin operations overview (issue #68) — one aggregated board. */
export const overviewKeys = {
  all: ['admin', 'overview'] as const,
};

export const followUpKeys = {
  all: ['follow-ups'] as const,
  /** One cache entry per status tab (and acting profile, issue #486/#295). */
  mine: (status?: FollowUpStatus, patientProfileId?: string | null) =>
    ['follow-ups', 'mine', status ?? 'all', patientProfileId ?? 'all'] as const,
  slots: (followUpId: string, doctorProfileId: string) =>
    ['follow-ups', followUpId, 'slots', doctorProfileId] as const,
};

/**
 * Public doctor directory (issues #1/#13): one list key per filter pair, plus
 * a stable directory key used to resolve `doctorProfileId` → name. Availability
 * slots live under their own root so a booking can refresh slot lists without
 * refetching every doctor.
 */
export const doctorKeys = {
  all: ['doctors'] as const,
  list: (specialty: string | null, q: string | null) =>
    ['doctors', 'list', specialty, q] as const,
  directory: () => ['doctors', 'directory'] as const,
  profile: (doctorProfileId: string) => ['doctors', 'profile', doctorProfileId] as const,
  slotsRoot: ['doctors', 'slots'] as const,
  slots: (doctorProfileId: string, from?: string, to?: string) =>
    ['doctors', 'slots', doctorProfileId, from ?? null, to ?? null] as const,
  specialties: () => ['specialties'] as const,
};

/** The doctor's queue panel: the live list plus the running-delay knob. */
export const queueKeys = {
  all: ['queue'] as const,
  today: () => ['queue', 'today'] as const,
  runningDelay: () => ['queue', 'running-delay'] as const,
};

/**
 * Care threads. The list is profile-scoped; the detail key nests under the
 * same root so invalidating `all` (e.g. after a future thread mutation)
 * covers both.
 */
export const careThreadKeys = {
  all: ['care-threads'] as const,
  list: (profileId: string) => ['care-threads', profileId] as const,
  detail: (threadId: string) => ['care-threads', 'detail', threadId] as const,
};

/**
 * Health profile entries. Writes only ever touch the one section they edit,
 * under the one profile the acting user selected — never `healthKeys.all`.
 */
export const healthKeys = {
  all: ['health'] as const,
  byProfile: (profileId: string) => ['health', profileId] as const,
  section: (profileId: string, section: HealthSectionKey) =>
    ['health', profileId, section] as const,
};

/**
 * Dependents live under `/patients/me`, not a profile route, so they are
 * deliberately *not* profile-scoped: the server keys them to the session.
 */
export const dependentKeys = {
  all: ['dependents'] as const,
};

export const profileKeys = {
  all: ['patient-profiles'] as const,
  me: () => ['patient-profiles', 'me'] as const,
};

/** Per-facility admin resources (members, invites, fulfillment queue). */
export const facilityKeys = {
  all: ['facility'] as const,
  members: (facilityId: string) => ['facility', facilityId, 'members'] as const,
  invites: (facilityId: string) => ['facility', facilityId, 'invites'] as const,
  queue: (facilityId: string) => ['facility', facilityId, 'queue'] as const,
};

/** The public facility search — one key per search input (search only, no mutations). */
export const facilitySearchKeys = {
  all: ['facilities'] as const,
  list: (params: { type?: string; lat?: number; lng?: number; query?: string }) =>
    ['facilities', params.type ?? null, params.lat ?? null, params.lng ?? null, params.query ?? null] as const,
  /** Eligible facilities for one catalog item, with their price in force (#258). */
  eligible: (
    catalogItemCode: string,
    params: { type?: string; lat?: number; lng?: number; query?: string },
  ) =>
    [
      'facilities',
      'eligible',
      catalogItemCode,
      params.type ?? null,
      params.lat ?? null,
      params.lng ?? null,
      params.query ?? null,
    ] as const,
  /** One facility's public price history (#258) — read per card, never mutated. */
  priceHistory: (facilityId: string) => ['facilities', 'prices', facilityId] as const,
};

/** Admin audit tables: one root, one key per tab+filter combination. */
export const auditKeys = {
  all: ['admin', 'audit'] as const,
  page: (tab: string, query: unknown) => ['admin', 'audit', tab, query] as const,
};

export const adminMetricsKeys = {
  all: ['admin', 'metrics'] as const,
  range: (from: string, to: string) => ['admin', 'metrics', from, to] as const,
};

/** Stuck-referral queue and the reassignment picker. */
export const referralKeys = {
  all: ['admin', 'referrals'] as const,
  stuck: (olderThan: string) => ['admin', 'referrals', 'stuck', olderThan] as const,
  stuckRoot: () => ['admin', 'referrals', 'stuck'] as const,
  candidatesRoot: () => ['admin', 'referrals', 'candidates'] as const,
  candidates: (specialtyId: string) =>
    ['admin', 'referrals', 'candidates', specialtyId] as const,
};

/** Readiness / jobs / outbox — three sibling views under one root. */
export const systemKeys = {
  all: ['admin', 'system'] as const,
  readiness: () => ['admin', 'system', 'readiness'] as const,
  jobs: () => ['admin', 'system', 'jobs'] as const,
  outbox: () => ['admin', 'system', 'outbox'] as const,
};

/**
 * Feature flags. `list` and `history` stay *siblings* under `all` (the
 * original rule, preserved): invalidating the list must not refetch the
 * audit lookup and vice-versa — only `flagKeys.all` (the write path) hits
 * both.
 */
export const flagKeys = {
  all: ['admin', 'flags'] as const,
  list: () => ['admin', 'flags', 'list'] as const,
  history: () => ['admin', 'flags', 'history'] as const,
};

/** Controlled medication vocabulary searched from the prescription form (#426). */
export const medicationKeys = {
  all: ['medications'] as const,
  search: (query: string) => ['medications', 'search', query] as const,
};

export const catalogKeys = {
  all: ['admin', 'catalogs'] as const,
  page: (catalog: string, search: string, page: number, pageSize: number) =>
    ['admin', 'catalogs', catalog, search, page, pageSize] as const,
  usage: (catalog: string, id: string) => ['admin', 'catalogs', catalog, id, 'usage'] as const,
  /** Unpaged real lists (specialties, symptoms) from issue #483. */
  collection: (catalog: string) => ['admin', 'catalogs', catalog, 'collection'] as const,
  mappings: (symptomId: string) => ['admin', 'catalogs', 'symptoms', symptomId, 'specialties'] as const,
};

export const accountKeys = {
  all: ['account'] as const,
  dataExport: () => ['account', 'data-export'] as const,
  /** "Who viewed my records" — account-scoped, cursor-paginated. */
  accessLog: (filters: unknown) => ['account', 'access-log', filters] as const,
};

/**
 * Doctor verification review queue (issue #64). `list` is the pending queue;
 * `detail` nests under the same root so one decision invalidation refreshes
 * both. The per-doctor decision history is read from `auditKeys`, not here —
 * it is the audit trail's data, not a verification resource of its own.
 */
export const verificationKeys = {
  all: ['admin', 'verifications'] as const,
  list: () => ['admin', 'verifications', 'list'] as const,
  detail: (doctorProfileId: string) => ['admin', 'verifications', 'detail', doctorProfileId] as const,
};

/** Escrow intents, the facility payout ledger, and wallet linking. */
export const paymentKeys = {
  all: ['payments'] as const,
  intent: (intentId: string) => ['payments', 'intent', intentId] as const,
  walletLink: () => ['payments', 'wallet-link'] as const,
  /** Root over every facility's ledger: an intent action moves held/released
   *  totals we cannot attribute to a single facility from the intent alone. */
  ledgers: () => ['payments', 'ledger'] as const,
  ledger: (facilityId: string, filters: unknown) =>
    ['payments', 'ledger', facilityId, filters] as const,
  /** The patient's payment history (infinite list + one entry). */
  history: (filters?: unknown) =>
    filters !== undefined
      ? (['payments', 'mine', filters] as const)
      : (['payments', 'mine'] as const),
  historyEntry: (entryId: string) => ['payments', 'mine', entryId] as const,
  /** The intent attached to an order — `null` when the order has none (issue #61). */
  orderIntent: (orderId: string) => ['payments', 'order', orderId] as const,
};

/** Doctor's abnormal-results inbox (polls every 30 s, acked rows drop off). */
export const resultKeys = {
  all: ['doctor', 'results'] as const,
  pendingAbnormal: () => ['doctor', 'results', 'pending-abnormal'] as const,
};

/** The doctor's subscribable ICS feed (token rotation writes through). */
export const calendarKeys = {
  all: ['doctor', 'calendar'] as const,
  feed: () => ['doctor', 'calendar', 'feed'] as const,
};

/** A patient's chart as the doctor sees it — every sub-resource is keyed by
 *  the charted patient id, so charts never bleed between patients. */
export const patientChartKeys = {
  all: (patientProfileId: string) => ['patient', patientProfileId] as const,
  health: (patientProfileId: string, section: HealthSectionKey) =>
    ['patient', patientProfileId, 'health', section] as const,
  careThread: (patientProfileId: string) =>
    ['patient', patientProfileId, 'care-thread'] as const,
  activeOrders: (patientProfileId: string) =>
    ['patient', patientProfileId, 'active-orders'] as const,
  recentResults: (patientProfileId: string) =>
    ['patient', patientProfileId, 'recent-results'] as const,
};

export const consultationKeys = {
  all: ['consultation'] as const,
  note: (appointmentId: string) => ['consultation', 'note', appointmentId] as const,
  /** Every page of the doctor's past consultations (#419). */
  mineAll: () => ['consultation', 'mine'] as const,
  mine: (cursor: string | null) => ['consultation', 'mine', cursor] as const,
};

export const insightKeys = {
  all: ['doctor', 'insights'] as const,
  params: (params: unknown) => ['doctor', 'insights', params] as const,
};

/** In-app notification inbox (issue #107). One list key per page size — the
 * cursor lives in the infinite query, never in the key (a cursor in the key
 * would create a cache entry per page and break invalidation). */
export const notificationKeys = {
  all: ['notifications'] as const,
  list: (limit: number) => ['notifications', 'list', limit] as const,
  streamTicket: () => ['notifications', 'stream-ticket'] as const,
};

export const messageKeys = {
  all: ['doctor', 'messages'] as const,
  threads: (filter: unknown, cursor: unknown, limit: number | undefined) =>
    ['doctor', 'messages', 'threads', filter, cursor, limit] as const,
  threadIdsForPatients: (patientProfileIds: readonly string[]) =>
    ['doctor', 'messages', 'thread-ids-for-patients', patientProfileIds] as const,
};

/** First-run onboarding summary (#121). One key per role: the server scopes
 * the response to the session, so there is nothing else to key on. */
export const onboardingKeys = {
  all: ['onboarding'] as const,
  patient: () => ['onboarding', 'patient'] as const,
  doctor: () => ['onboarding', 'doctor'] as const,
};
