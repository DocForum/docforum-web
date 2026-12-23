import { http } from 'msw';
import { db } from '../db';
import { addDays, parseIsoDate, todayIn } from '../../utils/date-input';
import { badRequest, notFound, paramId, respond } from '../helpers';

const MAX_RANGE_DAYS = 31;

export const doctorTodayHandlers = [
  // Real contract (issue #418): days are read in the doctor's zone, `to` is
  // inclusive, and a row without a slot is matched by when it last changed.
  http.get(
    '*/appointments/doctor',
    respond('list', ({ request }) => {
      const zone = db.doctorProfile?.timeZone ?? 'UTC';
      const query = new URL(request.url).searchParams;
      const from = query.get('from') ?? todayIn(zone);
      const to = query.get('to') ?? from;
      const status = query.get('status');
      if (!parseIsoDate(from) || !parseIsoDate(to)) {
        return badRequest('from and to must be YYYY-MM-DD.', 'INVALID_DATE');
      }
      if (to < from) return badRequest('to must not be before from.', 'INVALID_DATE_RANGE');
      if (to > addDays(from, MAX_RANGE_DAYS - 1)) {
        return badRequest('The range cannot exceed 31 days.', 'DATE_RANGE_TOO_LARGE');
      }
      const at = (row: (typeof db.doctorSchedule)[number]) => row.slot?.startTime ?? row.updatedAt;
      return db.doctorSchedule
        .filter((row) => {
          const day = todayIn(zone, new Date(at(row)));
          return day >= from && day <= to && (!status || row.status === status);
        })
        .sort((a, b) => at(a).localeCompare(at(b)));
    }),
  ),

  http.get(
    '*/appointments/:appointmentId/intake',
    respond('nullable', ({ params }) => {
      const intake = db.intakeForms.find(
        (form) => form.appointmentId === paramId(params, 'appointmentId'),
      );
      if (!intake) return notFound('intake form');
      return intake;
    }),
  ),
];
