import type { ReferralStatus } from '../../types/models';

/** Patient-facing status wording, shared by the referral list and the
 * referral detail page (issues #4, #527). */
export const PATIENT_REFERRAL_STATUS_LABEL: Record<ReferralStatus, string> = {
  pending: 'Waiting for your answer',
  accepted: 'Accepted — appointment booked',
  declined: 'Declined',
  completed: 'Completed',
  expired: 'Expired',
  cancelled: 'Cancelled',
};
