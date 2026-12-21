// Stores the person's own language choice across reloads (issue #492). It is
// a UI preference only, like the theme and time-zone keys; session and
// personal data stay in memory.
import { isLocale, type Locale } from './locales';

export const LOCALE_STORAGE_KEY = 'docforum-locale';

export function readStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : null;
  } catch {
    // Storage can be unavailable (private mode / blocked cookies).
    return null;
  }
}

export function storeLocale(locale: Locale | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (locale === null) window.localStorage.removeItem(LOCALE_STORAGE_KEY);
    else window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Preference stays session-only when storage is unavailable.
  }
}
