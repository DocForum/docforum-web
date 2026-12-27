import type { Translate } from '../../i18n/useT';
import type { Appointment, DoctorAppointment } from '../../types/models';

/** The queue has its own no-show wording ("No show"), deliberately different
 * from referrals ("Did not attend") and availability ("marked as a no-show"). */
export function statusLabel(
  status: Appointment['status'] | DoctorAppointment['status'],
  t: Translate,
): string {
  switch (status) {
    case 'scheduled':
      return t('doctorToday.status.scheduled', 'Scheduled');
    case 'checked_in':
      return t('doctorToday.status.checked_in', 'Checked in');
    case 'in_progress':
      return t('doctorToday.status.in_progress', 'In progress');
    case 'completed':
      return t('doctorToday.status.completed', 'Completed');
    case 'cancelled':
      return t('doctorToday.status.cancelled', 'Cancelled');
    case 'late_cancelled':
      return t('doctorToday.status.late_cancelled', 'Cancelled late');
    case 'no_show':
      return t('doctorToday.status.no_show', 'No show');
  }
}
