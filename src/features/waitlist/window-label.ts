import type { MessageValues } from '../../i18n/useT';
import type { PreferredTimeWindow } from '../../types/models';

/** Signature of `useT()`, so this module stays free of React. */
export type Translate = (id: string, defaultMessage: string, values?: MessageValues) => string;

/** Shared by the join dialog and the waitlist manager so both offer the same
 * preferred-window vocabulary, in the same order. Kept out of the component
 * file so fast refresh can treat `JoinWaitlistDialog` as components-only. */
export const WINDOW_ORDER: readonly PreferredTimeWindow[] = [
  'anytime',
  'morning',
  'afternoon',
  'evening',
];

/**
 * Hour of day in the locale's own clock, e.g. "12:00 PM" in English and
 * "12:00" in Spanish. UTC is fixed on purpose: only the clock convention is
 * wanted here, not the reader's time zone.
 */
export function hourLabel(hour: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2026, 0, 1, hour, 0, 0)));
}

/**
 * Preferred-window label, translated and formatted for `locale` (issue #443).
 * The clock hours are interpolated from the locale's time format instead of a
 * hard-coded "12pm"/"5pm".
 */
export function windowLabel(
  value: PreferredTimeWindow,
  t: Translate,
  locale: string,
): string {
  const noon = hourLabel(12, locale);
  const evening = hourLabel(17, locale);

  switch (value) {
    case 'morning':
      return t('waitlist.window.morning', 'Mornings (before {noon})', { noon });
    case 'afternoon':
      return t('waitlist.window.afternoon', 'Afternoons ({noon}–{evening})', { noon, evening });
    case 'evening':
      return t('waitlist.window.evening', 'Evenings (after {evening})', { evening });
    case 'anytime':
    default:
      return t('waitlist.window.anytime', 'Any time');
  }
}
