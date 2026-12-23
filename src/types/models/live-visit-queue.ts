// --- Live visit queue (#32, #505) --------------------------------------------
// Real response shape served by docforum-core's
// `GET /appointments/:id/queue` and `POST /appointments/:id/check-in`.

export type QueuePhase = 'not_open' | 'can_check_in' | 'waiting' | 'being_seen';

export interface AppointmentQueue {
  /** Earlier same-day appointments still not completed. null means no queue
   * position is available yet — not the same as being first. */
  position: number | null;
  /** Minutes. Always rendered as an estimate. */
  estimatedWaitMinutes: number | null;
  checkedInAt: string | null;
  startedAt: string | null;
}
