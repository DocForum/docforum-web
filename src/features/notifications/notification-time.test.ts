import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useT } from '../../i18n/useT';
import { render, screen } from '../../test/render';
import { formatNotificationTime, formatNotificationTimestamp } from './notification-time';

const NOW = new Date('2026-10-21T12:00:00.000Z');
const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const ago = (ms: number): string => new Date(NOW.getTime() - ms).toISOString();

/** The expected date text, with the zone stated rather than read from the host. */
function expectedDate(iso: string, options: Intl.DateTimeFormatOptions, timeZone = 'UTC'): string {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone }).format(new Date(iso));
}

// The module formats dates in the runtime's zone, so pin that zone.
beforeEach(() => {
  vi.stubEnv('TZ', 'UTC');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('formatNotificationTime', () => {
  it.each([
    ['0 s', 0, 'just now'],
    ['59 s', 59 * SECOND, 'just now'],
    ['60 s', 60 * SECOND, '1 min ago'],
    ['59 min', 59 * MINUTE, '59 min ago'],
    ['59 min 59 s', 59 * MINUTE + 59 * SECOND, '59 min ago'],
    ['60 min', 60 * MINUTE, '1 h ago'],
    ['23 h', 23 * HOUR, '23 h ago'],
    ['23 h 59 min', 23 * HOUR + 59 * MINUTE, '23 h ago'],
    ['24 h', 24 * HOUR, '1 d ago'],
    ['6 d', 6 * DAY, '6 d ago'],
    ['6 d 23 h', 6 * DAY + 23 * HOUR, '6 d ago'],
  ])('at %s old', (_age, ms, expected) => {
    expect(formatNotificationTime(ago(ms), NOW)).toBe(expected);
  });

  it.each([
    ['7 d', 7 * DAY],
    ['8 d', 8 * DAY],
  ])('falls back to a date without a year at %s old', (_age, ms) => {
    const iso = ago(ms);
    expect(formatNotificationTime(iso, NOW)).toBe(expectedDate(iso, { day: 'numeric', month: 'short' }));
  });

  it('includes the year for a date in another year', () => {
    const iso = '2025-12-30T12:00:00.000Z';
    const result = formatNotificationTime(iso, NOW);
    expect(result).toBe(expectedDate(iso, { day: 'numeric', month: 'short', year: 'numeric' }));
    expect(result).toContain('2025');
  });

  it('reads a timestamp 30 seconds in the future as "just now"', () => {
    expect(formatNotificationTime(ago(-30 * SECOND), NOW)).toBe('just now');
  });

  it.each(['not a date', '', '2026-13-45T00:00:00Z'])('returns unparseable input %j unchanged', (value) => {
    expect(formatNotificationTime(value, NOW)).toBe(value);
  });

  it('renders every relative band through the real Spanish catalogue', () => {
    function Times() {
      const t = useT();
      const ages = [0, MINUTE, 5 * MINUTE, HOUR, 5 * HOUR, DAY, 5 * DAY];
      return createElement(
        'p',
        { 'data-testid': 'times' },
        ages.map((ms) => formatNotificationTime(ago(ms), NOW, t)).join(' | '),
      );
    }
    render(createElement(Times), { locale: 'es' });
    expect(screen.getByTestId('times')).toHaveTextContent(
      'ahora mismo | hace 1 min | hace 5 min | hace 1 h | hace 5 h | hace 1 d | hace 5 d',
    );
  });
});

describe('formatNotificationTimestamp', () => {
  const ISO = '2026-10-21T23:30:00.000Z';
  const OPTIONS = { dateStyle: 'medium', timeStyle: 'short' } as const;

  it.each(['UTC', 'Pacific/Auckland', 'America/Los_Angeles'])('gives the full date and time in %s', (zone) => {
    vi.stubEnv('TZ', zone);
    expect(formatNotificationTimestamp(ISO)).toBe(expectedDate(ISO, OPTIONS, zone));
  });

  it('returns unparseable input unchanged', () => {
    expect(formatNotificationTimestamp('not a date')).toBe('not a date');
  });
});
