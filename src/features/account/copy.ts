import type { AccessActorRole, AccessReason, AccessRecordType } from '../../types/models';
import { createFormatters } from '../../i18n/format';
import { plainTranslate, type Translator } from '../../i18n/useT';

export const ROLE_LABEL: Record<AccessActorRole, string> = {
  doctor: 'Clinician',
  facility: 'Facility',
  patient: 'You',
  admin: 'DocForum staff',
};

export const RECORD_LABEL: Record<AccessRecordType, string> = {
  health_profile: 'your health profile',
  appointment: 'an appointment',
  referral: 'a referral',
  order: 'an order',
  dependent: 'a dependent record',
};

export const REASON_COPY: Record<AccessReason, string> = {
  consultation: 'Opened while treating you at a visit.',
  order_fulfillment: 'Opened to carry out an order for you.',
  result_delivery: 'Opened to send you a result.',
  handover_claim: 'Opened while a record was being handed over.',
  support: 'Opened by DocForum staff while handling a request about your account.',
};

export const FILTER_OPTIONS: { value: AccessRecordType; label: string }[] = [
  { value: 'health_profile', label: 'Health profile' },
  { value: 'appointment', label: 'Appointments' },
  { value: 'referral', label: 'Referrals' },
  { value: 'order', label: 'Orders' },
  { value: 'dependent', label: 'Dependents' },
];

/** The log is written by docforum-core, which may add a reason before this
 * repo adds its sentence — an unknown value must not render "undefined" on a
 * privacy screen. */
export function roleLabel(role: AccessActorRole, t: Translator = plainTranslate): string {
  switch (role) {
    case 'doctor':
      return t('accessLog.role.doctor', 'Clinician');
    case 'facility':
      return t('accessLog.role.facility', 'Facility');
    case 'patient':
      return t('accessLog.role.patient', 'You');
    case 'admin':
      return t('accessLog.role.admin', 'DocForum staff');
    default:
      return t('accessLog.role.unknown', 'Someone with access');
  }
}

export function recordLabel(recordType: AccessRecordType, t: Translator = plainTranslate): string {
  switch (recordType) {
    case 'health_profile':
      return t('accessLog.record.healthProfile', 'your health profile');
    case 'appointment':
      return t('accessLog.record.appointment', 'an appointment');
    case 'referral':
      return t('accessLog.record.referral', 'a referral');
    case 'order':
      return t('accessLog.record.order', 'an order');
    case 'dependent':
      return t('accessLog.record.dependent', 'a dependent record');
    default:
      return t('accessLog.record.unknown', 'part of your record');
  }
}

export function reasonCopy(reason: AccessReason, t: Translator = plainTranslate): string {
  switch (reason) {
    case 'consultation':
      return t('accessLog.reason.consultation', 'Opened while treating you at a visit.');
    case 'order_fulfillment':
      return t('accessLog.reason.orderFulfillment', 'Opened to carry out an order for you.');
    case 'result_delivery':
      return t('accessLog.reason.resultDelivery', 'Opened to send you a result.');
    case 'handover_claim':
      return t('accessLog.reason.handoverClaim', 'Opened while a record was being handed over.');
    case 'support':
      return t(
        'accessLog.reason.support',
        'Opened by DocForum staff while handling a request about your account.',
      );
    default:
      return t('accessLog.reason.unknown', 'Opened as part of your care.');
  }
}

export function filterOptionLabel(
  recordType: AccessRecordType,
  t: Translator = plainTranslate,
): string {
  switch (recordType) {
    case 'health_profile':
      return t('accessLog.filter.healthProfile', 'Health profile');
    case 'appointment':
      return t('accessLog.filter.appointment', 'Appointments');
    case 'referral':
      return t('accessLog.filter.referral', 'Referrals');
    case 'order':
      return t('accessLog.filter.order', 'Orders');
    case 'dependent':
      return t('accessLog.filter.dependent', 'Dependents');
    default:
      return recordType;
  }
}

export function formatWhen(occurredAt: string): string {
  const date = new Date(occurredAt);
  return Number.isNaN(date.getTime()) ? occurredAt : createFormatters().formatDateTime(date);
}

/** No support mailbox is configured anywhere in this repo yet, so the
 * report-a-concern link is built from `VITE_SUPPORT_EMAIL` and simply is not
 * a link when that is unset — pointing patients at an address that does not
 * exist is worse than telling them the channel is not wired up. */
export function reportConcernHref(): string | null {
  const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL;
  if (!supportEmail) return null;
  const subject = 'Concern about access to my health record';
  return `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}`;
}
