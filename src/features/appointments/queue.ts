import type { AppointmentQueue, QueuePhase } from '../../types/models';

/** The issue asks for an alert at "1–2 patients ahead". */
export const NOTIFY_AT_OR_BELOW = 2;

/** Assumed default matching docforum-core's `CHECK_IN_WINDOW_MINUTES`
 * (not exposed over HTTP — see docs.d/505-appointment-queue-window.md). */
export const CHECK_IN_WINDOW_MINUTES = 30;

const WINDOW_MS = CHECK_IN_WINDOW_MINUTES * 60_000;

export function checkInOpensAt(slotStartIso: string): Date | null {
  const start = Date.parse(slotStartIso);
  return Number.isNaN(start) ? null : new Date(start - WINDOW_MS);
}

export function checkInClosesAt(slotStartIso: string): Date | null {
  const start = Date.parse(slotStartIso);
  return Number.isNaN(start) ? null : new Date(start + WINDOW_MS);
}

export function isCheckInWindowClosed(slotStartIso: string, now: Date): boolean {
  const closes = checkInClosesAt(slotStartIso);
  return closes !== null && now.getTime() > closes.getTime();
}

/** Derive the UI phase from the real queue payload and the slot start time. */
export function deriveQueuePhase(
  queue: AppointmentQueue,
  slotStartIso: string,
  now: Date,
): QueuePhase {
  if (queue.startedAt) return 'being_seen';
  if (queue.checkedInAt) return 'waiting';
  const opens = checkInOpensAt(slotStartIso);
  const closes = checkInClosesAt(slotStartIso);
  if (opens && closes && now.getTime() >= opens.getTime() && now.getTime() <= closes.getTime()) {
    return 'can_check_in';
  }
  return 'not_open';
}

/** "Being seen" is worth an alert however long the queue looked a moment
 * ago — it is the state the whole feature exists to save waiting for. */
export function shouldNotify(queue: AppointmentQueue): boolean {
  if (queue.startedAt) return true;
  return (
    Boolean(queue.checkedInAt) &&
    queue.position !== null &&
    queue.position <= NOTIFY_AT_OR_BELOW
  );
}

/** Two identical reads must produce one alert, not one per poll — but a
 * position that moves 3 → 2 → 1 is three different states. */
export function queueSignature(queue: AppointmentQueue): string {
  const state = queue.startedAt ? 'being_seen' : queue.checkedInAt ? 'waiting' : 'not_checked_in';
  return `${state}:${queue.position ?? 'unknown'}`;
}

export function notificationBody(queue: AppointmentQueue): string {
  if (queue.startedAt) return 'It is your turn now.';
  const ahead = queue.position ?? 0;
  const wait = queue.estimatedWaitMinutes === null ? '' : ` — about ${queue.estimatedWaitMinutes} min (estimate)`;
  return `About ${ahead} ahead of you${wait}.`;
}

/** Check-in is offered only when the patient has not already checked in or
 * started, and `now` is within the assumed 30-minute window either side of
 * the appointment start time. */
export function canCheckIn(queue: AppointmentQueue, slotStartIso: string, now: Date): boolean {
  return deriveQueuePhase(queue, slotStartIso, now) === 'can_check_in';
}
