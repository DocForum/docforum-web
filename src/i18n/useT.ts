import { cloneElement, isValidElement, type ReactNode } from 'react';
import { createIntl, createIntlCache, useIntl } from 'react-intl';

export type MessageValues = Record<string, string | number | boolean | Date | null | undefined>;
export type Translator = (id: string, defaultMessage: string, values?: MessageValues) => string;
export type RichTextTag = (chunks: Array<string | ReactNode>) => ReactNode;
export type RichTextTags = Record<string, RichTextTag>;
export type RichTextTranslator = (
  id: string,
  defaultMessage: string,
  tags: RichTextTags,
  values?: MessageValues,
) => ReactNode;

/** The shape returned by `useT`, so pure helpers can accept a translator
 * without ever hard-coding a message id of their own. */
export type Translate = (id: string, defaultMessage: string, values?: MessageValues) => string;

const fallbackIntl = createIntl({ locale: 'en', messages: {} }, createIntlCache());

/**
 * Translator for pure helpers called outside an `IntlProvider` (unit tests,
 * non-React modules). It renders the English `defaultMessage`, including ICU
 * plurals and values, so callers keep their English behaviour by default.
 */
export const plainTranslate: Translate = (id, defaultMessage, values) =>
  fallbackIntl.formatMessage({ id, defaultMessage }, values);

/**
 * `t(id, defaultMessage, values)` — the single way components read copy.
 *
 * `defaultMessage` is the English fallback carried in code, so the UI renders
 * correctly before a lazy locale chunk resolves (and if it fails to load).
 * Interpolation/pluralisation always goes through ICU `values`, never string
 * concatenation.
 */
export function useT(): Translator {
  const intl = useIntl();
  return (id: string, defaultMessage: string, values?: MessageValues): string =>
    intl.formatMessage({ id, defaultMessage }, values);
}

/**
 * Rich-text counterpart of `useT`: messages keep inline tags such as
 * `<strong>...</strong>` or `<privacy>...</privacy>`, and `tags` maps each tag
 * name to the React element that wraps its translated chunks. The whole
 * message (including ICU plural/select branches) stays one catalogue entry,
 * rather than splitting a sentence around a link.
 */
export function useRichT(): RichTextTranslator {
  const intl = useIntl();
  return (id, defaultMessage, tags, values): ReactNode => {
    // react-intl returns the formatted message as an array of chunks, so each
    // element returned by a tag function needs a stable key to avoid React's
    // "Each child in a list should have a unique key prop" warning.
    let tagIndex = 0;
    const keyedTags: RichTextTags = {};
    for (const [name, renderTag] of Object.entries(tags)) {
      keyedTags[name] = (chunks) => {
        const element = renderTag(chunks);
        const key = `${id}-${name}-${tagIndex}`;
        tagIndex += 1;
        return isValidElement(element) ? cloneElement(element, { key }) : element;
      };
    }
    return intl.formatMessage({ id, defaultMessage }, { ...values, ...keyedTags }) as ReactNode;
  };
}
