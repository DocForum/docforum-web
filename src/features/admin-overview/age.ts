import { englishTranslator } from '../../i18n/englishTranslator';
import type { Translate } from '../../i18n/useT';

/** How long the oldest item in a queue has been waiting. Pure and
 * clock-injected so the boundary cases are testable. */
export function formatAge(oldestAt: string | null, now: Date, t: Translate = englishTranslator): string {
  if (!oldestAt) return t('adminOverview.age.nothingWaiting', 'Nothing waiting');
  const then = Date.parse(oldestAt);
  if (Number.isNaN(then)) return t('adminOverview.age.unavailable', 'Age unavailable');

  const minutes = Math.floor((now.getTime() - then) / 60_000);
  if (minutes < 1) return t('adminOverview.age.justArrived', 'Just arrived');
  if (minutes < 60) {
    return t('adminOverview.age.minutes', '{count, plural, one {# minute} other {# minutes}}', { count: minutes });
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return t('adminOverview.age.hours', '{count, plural, one {# hour} other {# hours}}', { count: hours });
  }

  const days = Math.floor(hours / 24);
  return t('adminOverview.age.days', '{count, plural, one {# day} other {# days}}', { count: days });
}
