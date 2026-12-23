import { describe, expect, it } from 'vitest';
import { makeAvailabilitySlot } from '../../test/factories';
import type { AvailabilitySlot } from '../../types/models';
import {
  buildWeekSlots,
  currentWeekStart,
  maxSlotsPerDay,
  nextAvailableAfterWeek,
  slotClockRange,
  slotDayLabel,
  weekUtcRange,
  type WeekDaySlots,
} from './week';

const LONDON = 'Europe/London';
const AUCKLAND = 'Pacific/Auckland';
const LOS_ANGELES = 'America/Los_Angeles';

/** London's clocks go forward at 01:00 UTC on Sunday 29 March 2026. */
const LONDON_DST_WEEK = '2026-03-23';
/** Auckland's clocks go back at 14:00 UTC on Saturday 4 April (Sunday 5 April, local). */
const AUCKLAND_DST_WEEK = '2026-03-30';

function slot(id: string, startTime: string, minutes = 30): AvailabilitySlot {
  return makeAvailabilitySlot({
    id,
    startTime,
    endTime: new Date(Date.parse(startTime) + minutes * 60_000).toISOString(),
  });
}

/** `{ date: [slot ids] }` for the days that have any. */
function idsByDate(days: readonly WeekDaySlots[]): Record<string, string[]> {
  return Object.fromEntries(
    days.filter((day) => day.slots.length > 0).map((day) => [day.date, day.slots.map(({ id }) => id)]),
  );
}

describe('currentWeekStart', () => {
  it.each([
    ['Monday', '2026-10-19T12:00:00.000Z'],
    ['midweek', '2026-10-21T12:00:00.000Z'],
    ['Sunday', '2026-10-25T12:00:00.000Z'],
  ])('returns the Monday of the week for a %s', (_day, now) => {
    expect(currentWeekStart(new Date(now), 'UTC')).toBe('2026-10-19');
  });

  it("uses the patient's date, not the UTC date, around midnight", () => {
    const sundayNightUtc = new Date('2026-10-18T23:30:00.000Z');
    expect(currentWeekStart(sundayNightUtc, 'UTC')).toBe('2026-10-12');
    expect(currentWeekStart(sundayNightUtc, AUCKLAND)).toBe('2026-10-19');

    const mondayMorningUtc = new Date('2026-10-19T03:00:00.000Z');
    expect(currentWeekStart(mondayMorningUtc, 'UTC')).toBe('2026-10-19');
    expect(currentWeekStart(mondayMorningUtc, LOS_ANGELES)).toBe('2026-10-12');
  });

  it('moves to the next week at local midnight after a DST change', () => {
    expect(currentWeekStart(new Date('2026-03-29T22:59:00.000Z'), LONDON)).toBe('2026-03-23');
    expect(currentWeekStart(new Date('2026-03-29T23:00:00.000Z'), LONDON)).toBe('2026-03-30');
  });
});

describe('weekUtcRange', () => {
  it('covers seven local days, one hour short in a spring-forward week', () => {
    expect(weekUtcRange(LONDON_DST_WEEK, 0, 7, LONDON)).toEqual({
      from: '2026-03-23T00:00:00.000Z',
      to: '2026-03-29T23:00:00.000Z',
    });
  });

  it('covers seven local days, one hour long in a fall-back week', () => {
    expect(weekUtcRange(AUCKLAND_DST_WEEK, 0, 7, AUCKLAND)).toEqual({
      from: '2026-03-29T11:00:00.000Z',
      to: '2026-04-05T12:00:00.000Z',
    });
  });

  it('starts the following range where the visible week ends', () => {
    const visible = weekUtcRange(LONDON_DST_WEEK, 0, 7, LONDON);
    expect(weekUtcRange(LONDON_DST_WEEK, 7, 7, LONDON)).toEqual({
      from: visible.to,
      to: '2026-04-05T23:00:00.000Z',
    });
  });
});

describe('buildWeekSlots', () => {
  it('returns seven Monday-first days even with no slots', () => {
    const days = buildWeekSlots([], '2026-10-19', 'UTC');
    expect(days.map(({ date }) => date)).toEqual([
      '2026-10-19',
      '2026-10-20',
      '2026-10-21',
      '2026-10-22',
      '2026-10-23',
      '2026-10-24',
      '2026-10-25',
    ]);
    expect(idsByDate(days)).toEqual({});
  });

  it('sorts each day by start time without reordering the input', () => {
    const slots = [
      slot('late', '2026-10-20T15:00:00.000Z'),
      slot('early', '2026-10-20T08:00:00.000Z'),
      slot('noon', '2026-10-20T12:00:00.000Z'),
    ];
    expect(idsByDate(buildWeekSlots(slots, '2026-10-19', 'UTC'))).toEqual({
      '2026-10-20': ['early', 'noon', 'late'],
    });
    expect(slots.map(({ id }) => id)).toEqual(['late', 'early', 'noon']);
  });

  it('drops slots outside the week', () => {
    const slots = [
      slot('before', '2026-10-18T23:30:00.000Z'),
      slot('first', '2026-10-19T00:00:00.000Z'),
      slot('last', '2026-10-25T23:30:00.000Z'),
      slot('after', '2026-10-26T00:00:00.000Z'),
    ];
    expect(idsByDate(buildWeekSlots(slots, '2026-10-19', 'UTC'))).toEqual({
      '2026-10-19': ['first'],
      '2026-10-25': ['last'],
    });
  });

  it("puts a 23:30 UTC slot on the next day when that is the patient's date", () => {
    const slots = [slot('late', '2026-07-14T23:30:00.000Z')];
    const datesIn = (zone: string) => Object.keys(idsByDate(buildWeekSlots(slots, '2026-07-13', zone)));
    expect(datesIn('UTC')).toEqual(['2026-07-14']);
    expect(datesIn(LONDON)).toEqual(['2026-07-15']);
    expect(datesIn(AUCKLAND)).toEqual(['2026-07-15']);
    expect(datesIn(LOS_ANGELES)).toEqual(['2026-07-14']);
  });

  it('buckets by local day on both sides of the London spring change', () => {
    const slots = [
      // GMT: 23:30 UTC on Saturday is still Saturday.
      slot('saturday-night', '2026-03-28T23:30:00.000Z'),
      slot('before-change', '2026-03-29T00:30:00.000Z'),
      slot('after-change', '2026-03-29T01:00:00.000Z'),
      // BST: 23:30 UTC on Sunday is already Monday of the next week.
      slot('next-week', '2026-03-29T23:30:00.000Z'),
    ];
    expect(idsByDate(buildWeekSlots(slots, LONDON_DST_WEEK, LONDON))).toEqual({
      '2026-03-28': ['saturday-night'],
      '2026-03-29': ['before-change', 'after-change'],
    });
    expect(idsByDate(buildWeekSlots(slots, '2026-03-30', LONDON))).toEqual({
      '2026-03-30': ['next-week'],
    });
  });

  it('keeps both passes through the repeated hour in order in Auckland', () => {
    const slots = [
      slot('second-0230', '2026-04-04T14:30:00.000Z'),
      slot('first-0230', '2026-04-04T13:30:00.000Z'),
      slot('sunday-end', '2026-04-05T11:30:00.000Z'),
      slot('monday', '2026-04-05T12:00:00.000Z'),
    ];
    expect(idsByDate(buildWeekSlots(slots, AUCKLAND_DST_WEEK, AUCKLAND))).toEqual({
      '2026-04-05': ['first-0230', 'second-0230', 'sunday-end'],
    });
  });
});

describe('maxSlotsPerDay', () => {
  it('is zero for no days and for an empty week', () => {
    expect(maxSlotsPerDay([])).toBe(0);
    expect(maxSlotsPerDay(buildWeekSlots([], '2026-10-19', 'UTC'))).toBe(0);
  });

  it('returns the size of the busiest day', () => {
    const slots = [
      slot('a', '2026-10-19T09:00:00.000Z'),
      slot('b', '2026-10-21T09:00:00.000Z'),
      slot('c', '2026-10-21T10:00:00.000Z'),
      slot('d', '2026-10-25T09:00:00.000Z'),
    ];
    expect(maxSlotsPerDay(buildWeekSlots(slots, '2026-10-19', 'UTC'))).toBe(2);
  });
});

describe('nextAvailableAfterWeek', () => {
  it('returns the earliest slot after the week, whatever the input order', () => {
    const slots = [
      slot('later', '2026-11-03T09:00:00.000Z'),
      slot('next', '2026-10-27T09:00:00.000Z'),
      slot('visible', '2026-10-21T09:00:00.000Z'),
    ];
    expect(nextAvailableAfterWeek(slots, '2026-10-19', 'UTC')?.id).toBe('next');
  });

  it('returns null when nothing follows the week', () => {
    expect(nextAvailableAfterWeek([], '2026-10-19', 'UTC')).toBeNull();
    const visible = [slot('visible', '2026-10-25T23:30:00.000Z')];
    expect(nextAvailableAfterWeek(visible, '2026-10-19', 'UTC')).toBeNull();
  });

  it('never offers a slot from before the week', () => {
    const before = slot('before', '2026-10-14T09:00:00.000Z');
    const after = slot('after', '2026-10-28T09:00:00.000Z');
    expect(nextAvailableAfterWeek([before], '2026-10-19', 'UTC')).toBeNull();
    expect(nextAvailableAfterWeek([before, after], '2026-10-19', 'UTC')?.id).toBe('after');
  });

  it("ends the week at the patient's midnight after a DST change", () => {
    const slots = [slot('late-sunday-utc', '2026-03-29T23:30:00.000Z')];
    expect(nextAvailableAfterWeek(slots, LONDON_DST_WEEK, LONDON)?.id).toBe('late-sunday-utc');
    expect(nextAvailableAfterWeek(slots, LONDON_DST_WEEK, 'UTC')).toBeNull();
  });
});

describe('slot labels', () => {
  it("reads the clock range in the patient's zone", () => {
    const late = slot('late', '2026-07-14T23:30:00.000Z');
    expect(slotClockRange(late, 'UTC')).toBe('23:30-00:00');
    expect(slotClockRange(late, LONDON)).toBe('00:30-01:00');
    expect(slotClockRange(late, AUCKLAND)).toBe('11:30-12:00');
  });

  it('skips the missing hour when a slot spans the spring change', () => {
    const spanning = slot('spanning', '2026-03-29T00:30:00.000Z', 60);
    expect(slotClockRange(spanning, LONDON)).toBe('00:30-02:30');
  });

  it("names the patient's day, matching the bucket the slot is in", () => {
    const late = slot('late', '2026-07-14T23:30:00.000Z');
    const dayNumber = (zone: string) => /\d+/.exec(slotDayLabel(late, zone))?.[0];
    expect(dayNumber('UTC')).toBe('14');
    expect(dayNumber(LONDON)).toBe('15');

    const bucket = buildWeekSlots([late], '2026-07-13', LONDON).find((day) => day.slots.length > 0);
    expect(slotDayLabel(late, LONDON)).toBe(bucket?.heading);
  });
});
