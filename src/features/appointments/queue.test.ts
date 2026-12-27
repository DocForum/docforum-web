import { describe, expect, it } from 'vitest';
import {
  canCheckIn,
  checkInClosesAt,
  checkInOpensAt,
  deriveQueuePhase,
  isCheckInWindowClosed,
  notificationBody,
  queueSignature,
  shouldNotify,
} from './queue';
import type { AppointmentQueue } from '../../types/models';

const SLOT_START = '2026-10-16T10:00:00Z';

function queue(overrides: Partial<AppointmentQueue> = {}): AppointmentQueue {
  return {
    position: null,
    estimatedWaitMinutes: null,
    checkedInAt: null,
    startedAt: null,
    ...overrides,
  };
}

describe('check-in window helpers', () => {
  it('opens 30 minutes before start and closes 30 minutes after start', () => {
    expect(checkInOpensAt(SLOT_START)?.toISOString()).toBe('2026-10-16T09:30:00.000Z');
    expect(checkInClosesAt(SLOT_START)?.toISOString()).toBe('2026-10-16T10:30:00.000Z');
    expect(isCheckInWindowClosed(SLOT_START, new Date('2026-10-16T10:30:00Z'))).toBe(false);
    expect(isCheckInWindowClosed(SLOT_START, new Date('2026-10-16T10:31:00Z'))).toBe(true);
  });
});

describe('deriveQueuePhase', () => {
  it('derives not_open, can_check_in, waiting and being_seen from real fields', () => {
    expect(deriveQueuePhase(queue(), SLOT_START, new Date('2026-10-16T09:29:00Z'))).toBe('not_open');
    expect(deriveQueuePhase(queue(), SLOT_START, new Date('2026-10-16T09:30:00Z'))).toBe('can_check_in');
    expect(deriveQueuePhase(queue(), SLOT_START, new Date('2026-10-16T10:30:00Z'))).toBe('can_check_in');
    expect(deriveQueuePhase(queue(), SLOT_START, new Date('2026-10-16T10:31:00Z'))).toBe('not_open');
    expect(
      deriveQueuePhase(queue({ checkedInAt: '2026-10-16T09:45:00Z' }), SLOT_START, new Date('2026-10-16T10:00:00Z')),
    ).toBe('waiting');
    expect(
      deriveQueuePhase(
        queue({ checkedInAt: '2026-10-16T09:45:00Z', startedAt: '2026-10-16T10:05:00Z' }),
        SLOT_START,
        new Date('2026-10-16T10:10:00Z'),
      ),
    ).toBe('being_seen');
  });
});

describe('canCheckIn', () => {
  it('offers the button only inside the window before check-in or start', () => {
    expect(canCheckIn(queue(), SLOT_START, new Date('2026-10-16T09:29:00Z'))).toBe(false);
    expect(canCheckIn(queue(), SLOT_START, new Date('2026-10-16T09:50:00Z'))).toBe(true);
    expect(canCheckIn(queue(), SLOT_START, new Date('2026-10-16T10:31:00Z'))).toBe(false);
    expect(canCheckIn(queue({ checkedInAt: '2026-10-16T09:40:00Z' }), SLOT_START, new Date('2026-10-16T09:50:00Z'))).toBe(false);
    expect(canCheckIn(queue({ startedAt: '2026-10-16T09:55:00Z' }), SLOT_START, new Date('2026-10-16T09:56:00Z'))).toBe(false);
  });
});

describe('shouldNotify', () => {
  it('alerts at two ahead and below, not at three', () => {
    const waiting = { checkedInAt: '2026-10-16T09:30:00Z' };
    expect(shouldNotify(queue({ ...waiting, position: 2 }))).toBe(true);
    expect(shouldNotify(queue({ ...waiting, position: 1 }))).toBe(true);
    expect(shouldNotify(queue({ ...waiting, position: 3 }))).toBe(false);
  });

  it('treats an unpublished position as nothing to alert about', () => {
    expect(shouldNotify(queue({ position: null, checkedInAt: '2026-10-16T09:30:00Z' }))).toBe(false);
  });

  it("alerts the moment it is the patient's turn", () => {
    expect(shouldNotify(queue({ checkedInAt: '2026-10-16T09:30:00Z', startedAt: '2026-10-16T10:00:00Z', position: 7 }))).toBe(true);
  });

  it('does not alert before check-in is complete', () => {
    expect(shouldNotify(queue({ position: 0 }))).toBe(false);
  });
});

describe('queueSignature', () => {
  it('is stable for an unchanged queue and changes with the position or state', () => {
    const waiting = queue({ checkedInAt: '2026-10-16T09:30:00Z', position: 3 });
    expect(queueSignature(waiting)).toBe(queueSignature({ ...waiting }));
    expect(queueSignature(waiting)).not.toBe(queueSignature({ ...waiting, position: 2 }));
    expect(queueSignature(waiting)).not.toBe(queueSignature({ ...waiting, startedAt: '2026-10-16T10:00:00Z' }));
  });

  it('keeps an unpublished position distinct from zero ahead', () => {
    expect(queueSignature(queue({ position: null }))).not.toBe(queueSignature(queue({ position: 0 })));
  });
});

describe('notificationBody', () => {
  it('labels the wait as an estimate and position as approximate', () => {
    expect(notificationBody(queue({ checkedInAt: 'x', position: 2, estimatedWaitMinutes: 12 }))).toBe(
      'About 2 ahead of you — about 12 min (estimate).',
    );
  });

  it('omits an estimate that does not exist', () => {
    expect(notificationBody(queue({ checkedInAt: 'x', position: 1 }))).toBe('About 1 ahead of you.');
  });

  it('says it is your turn', () => {
    expect(notificationBody(queue({ checkedInAt: 'x', startedAt: 'y' }))).toBe('It is your turn now.');
  });
});
