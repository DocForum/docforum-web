import { useEffect, useState, type ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { useLocaleStore } from '../store/locale-store';
import { loadMessagesWithFallback, type Messages } from './index';
import { DEFAULT_LOCALE } from './locales';

/**
 * Supplies ICU messages for the selected locale.
 *
 * The catalogue is loaded lazily; until it resolves, `IntlProvider` renders
 * with no messages and react-intl falls back to each call's `defaultMessage`
 * (English), so there is never a blank frame or a blocking spinner.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const { formattingLocale, currentDirection } = useLocaleStore();
  const patientLocale = formattingLocale.startsWith('en') ? 'en' : 'es';
  const [messages, setMessages] = useState<Messages>({});
  // Dev-only pseudo-locale preview (issue #515). The subscription is loaded
  // dynamically behind `import.meta.env.DEV`, which production builds inline
  // as `false`, so the pseudo module and its transform never ship there.
  const [pseudoPreview, setPseudoPreview] = useState(false);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    void import('./pseudo').then((pseudo) => {
      if (cancelled) return;
      setPseudoPreview(pseudo.isPseudoLocaleEnabled());
      unsubscribe = pseudo.subscribePseudoLocale(setPseudoPreview);
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setMessages((current) => (Object.keys(current).length === 0 ? current : {}));

    const load = async (): Promise<Messages> => {
      if (import.meta.env.DEV && pseudoPreview) {
        const { loadPseudoMessages } = await import('./pseudo');
        return loadPseudoMessages();
      }
      return loadMessagesWithFallback(patientLocale);
    };

    load()
      .then((loaded) => {
        if (!cancelled) setMessages(loaded);
      })
      .catch(() => {
        // A failed locale chunk must not take the app down — defaultMessage
        // still renders English.
        if (!cancelled) setMessages({});
      });

    return () => {
      cancelled = true;
    };
  }, [patientLocale, pseudoPreview]);

  const activeLocale = pseudoPreview ? 'en-US' : formattingLocale;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = activeLocale;
      document.documentElement.dir = currentDirection();
    }
  }, [activeLocale, currentDirection]);

  return (
    <IntlProvider
      locale={activeLocale}
      defaultLocale={DEFAULT_LOCALE}
      messages={messages}
      // Missing ids intentionally fall back to defaultMessage; the CI check
      // (npm run check:i18n) is what keeps catalogues complete, not runtime
      // warnings in the console.
      onError={() => undefined}
    >
      {children}
    </IntlProvider>
  );
}
