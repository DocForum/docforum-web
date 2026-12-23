// Pure helpers for the per-specialty claims queue (issue #65, real queue
// since #484): filtering by specialty and grouping callback rows by doctor.
import { englishTranslator } from '../../i18n/englishTranslator';
import type { Translator } from '../../i18n/useT';
import type { Specialty, SpecialtyClaim } from '../../types/models';

export const ALL_SPECIALTIES = '';

export interface QueueFilters {
  /** `''` means every specialty. */
  specialtyId: string;
}

/** Anything unrecognised in a hand-edited link falls back to the default. */
export function parseQueueSearch(params: URLSearchParams): QueueFilters {
  return {
    specialtyId: params.get('specialtyId')?.trim() ?? ALL_SPECIALTIES,
  };
}

/** Defaults are left out so the plain `/admin/verification` link stays canonical. */
export function toQueueSearch(filters: QueueFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.specialtyId) params.set('specialtyId', filters.specialtyId);
  return params;
}

const HOUR_MS = 60 * 60 * 1000;

/** Whole hours since `since`, or null for an unparseable timestamp. */
export function hoursSince(since: string, now: number): number | null {
  const start = Date.parse(since);
  if (Number.isNaN(start)) return null;
  return Math.max(0, Math.floor((now - start) / HOUR_MS));
}

/** Whole hours of queue age: prefer core's `queueAgeSeconds` when present. */
export function claimAgeHours(claim: Pick<SpecialtyClaim, 'queueAgeSeconds' | 'createdAt'>, now: number): number | null {
  if (typeof claim.queueAgeSeconds === 'number' && Number.isFinite(claim.queueAgeSeconds)) {
    return Math.max(0, Math.floor(claim.queueAgeSeconds / 3600));
  }
  return hoursSince(claim.createdAt, now);
}

export function formatAge(hours: number, t: Translator = englishTranslator): string {
  if (hours < 1) return t('adminVerification.age.underHour', 'under 1 h');
  if (hours < 48) return t('adminVerification.age.hours', '{hours} h', { hours });
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  // Past a week the extra hours are noise.
  return days < 7 && rest > 0
    ? t('adminVerification.age.daysHours', '{days} d {rest} h', { days, rest })
    : t('adminVerification.age.days', '{days, plural, one {# day} other {# days}}', { days });
}

/** Flat per-pair rows as docforum-core sends them, grouped per doctor so an
 * admin reviews a doctor's claims together. Core sends oldest first and the
 * console keeps that server order across pages — it never re-sorts. */
export interface DoctorClaims {
  doctorId: string;
  doctorName: string;
  claims: SpecialtyClaim[];
  oldestClaimAt: string;
}

export function groupClaimsByDoctor(claims: SpecialtyClaim[]): DoctorClaims[] {
  const groups = new Map<string, DoctorClaims>();
  for (const claim of claims) {
    const group = groups.get(claim.doctorId);
    if (group) group.claims.push(claim);
    else
      groups.set(claim.doctorId, {
        doctorId: claim.doctorId,
        doctorName: claim.doctor.fullName,
        claims: [claim],
        oldestClaimAt: claim.createdAt,
      });
  }
  return [...groups.values()];
}

/** Specialty options for the filter dropdown: every specialty in the loaded
 * claims, plus the selected one (which a filter may have removed from the
 * page), deduplicated, alphabetical. */
export function specialtyOptions(claims: SpecialtyClaim[], selectedId: string): Specialty[] {
  const byId = new Map<string, Specialty>();
  for (const claim of claims) byId.set(claim.specialty.id, claim.specialty);
  const selected = byId.get(selectedId);
  if (selectedId && !selected) byId.set(selectedId, { id: selectedId, name: selectedId, slug: selectedId });
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function formatBytes(bytes: number, t: Translator = englishTranslator): string {
  if (bytes < 1024) return t('adminVerification.bytes.bytes', '{size} B', { size: bytes });
  if (bytes < 1024 * 1024) {
    return t('adminVerification.bytes.kilobytes', '{size} KB', { size: (bytes / 1024).toFixed(0) });
  }
  return t('adminVerification.bytes.megabytes', '{size} MB', {
    size: (bytes / (1024 * 1024)).toFixed(1),
  });
}
