import { createIntl, createIntlCache } from 'react-intl';
import { afterEach, describe, expect, it } from 'vitest';
import { useLocaleStore } from '../store/locale-store';
import en from './messages/en.json';
import {
  applyPseudoLocaleFromLocation,
  isPseudoLocaleEnabled,
  isPseudoLocaleRequested,
  setPseudoLocale,
  subscribePseudoLocale,
  toPseudoMessage,
  toPseudoMessages,
} from './pseudo';

afterEach(() => {
  setPseudoLocale(false);
  useLocaleStore.setState({ formattingLocale: 'en-US' });
});

describe('pseudo-locale transform (#515)', () => {
  it('accents letters, pads about 35% and wraps the message in brackets', () => {
    expect(toPseudoMessage('Sign in')).toBe('[Ŝîĝñ îñ ~~~]');

    const source = 'The quick brown fox jumps over the lazy dog';
    const transformed = toPseudoMessage(source);
    const padding = Math.ceil(source.length * 0.35);
    expect(transformed.startsWith('[')).toBe(true);
    expect(transformed.endsWith(` ${'~'.repeat(padding)}]`)).toBe(true);
    expect(transformed).toContain('Ţĥé');
    expect(transformed).not.toContain('The');
  });

  it('keeps ICU placeholders intact', () => {
    const transformed = toPseudoMessage('Hello {name}, you have {count, number} new items');

    expect(transformed).toContain('{name}');
    expect(transformed).toContain('{count, number}');
    expect(transformed).toContain('Ĥéļļö');
    expect(transformed.startsWith('[')).toBe(true);
    expect(transformed.endsWith(']')).toBe(true);
  });

  it('preserves ICU plural syntax and branch text while keeping # and placeholders', () => {
    const transformed = toPseudoMessage(
      'You have {count, plural, one {# unread message} other {# unread messages}}',
    );

    expect(transformed).toContain(
      '{count, plural, one {# ûñŕéåð ɱéŝŝåĝé} other {# ûñŕéåð ɱéŝŝåĝéŝ}}',
    );

    const intl = createIntl(
      { locale: 'en-US', messages: { singular: transformed } },
      createIntlCache(),
    );
    const one = intl.formatMessage({ id: 'singular' }, { count: 1 });
    const many = intl.formatMessage({ id: 'singular' }, { count: 4 });
    expect(one).toContain('1 ûñŕéåð ɱéŝŝåĝé');
    expect(many).toContain('4 ûñŕéåð ɱéŝŝåĝéŝ');
    expect(one.startsWith('[')).toBe(true);
    expect(one.endsWith(']')).toBe(true);
  });

  it('preserves ICU select syntax and selectors while accenting branch text', () => {
    const transformed = toPseudoMessage(
      '{gender, select, female {She replied} male {He replied} other {They replied}}',
    );

    expect(transformed).toBe(
      '[{gender, select, female {Ŝĥé ŕéþļîéð} male {Ĥé ŕéþļîéð} other {Ţĥéý ŕéþļîéð}} ~~~~~~~~~~~~]',
    );

    const intl = createIntl(
      { locale: 'en-US', messages: { reply: transformed } },
      createIntlCache(),
    );
    const female = intl.formatMessage({ id: 'reply' }, { gender: 'female' });
    const other = intl.formatMessage({ id: 'reply' }, { gender: 'unknown' });
    expect(female).toContain('Ŝĥé ŕéþļîéð');
    expect(other).toContain('Ţĥéý ŕéþļîéð');
  });

  it('keeps rich-text tags untouched and accents only their contents', () => {
    const transformed = toPseudoMessage(
      'Read the <privacy>privacy page</privacy> and <strong>sign in</strong>.',
    );

    expect(transformed).toContain('<privacy>þŕîṽåçý þåĝé</privacy>');
    expect(transformed).toContain('<strong>ŝîĝñ îñ</strong>');
    expect(transformed).not.toContain('<þŕîṽåçý>');
  });

  it('transforms every English catalogue entry', () => {
    const messages = toPseudoMessages(en);

    expect(Object.keys(messages)).toHaveLength(Object.keys(en).length);
    expect(messages['i18n.language']).toBe('[Ļåñĝûåĝé ~~~]');
    for (const value of Object.values(messages)) {
      expect(value.startsWith('[')).toBe(true);
      expect(value.endsWith(']')).toBe(true);
    }
  });
});

describe('pseudo-locale dev selection (#515)', () => {
  it('recognises ?locale=pseudo and ignores it when not in a dev build', () => {
    expect(isPseudoLocaleRequested('?locale=pseudo')).toBe(true);
    expect(isPseudoLocaleRequested('?locale=es')).toBe(false);
    expect(isPseudoLocaleRequested('')).toBe(false);

    expect(applyPseudoLocaleFromLocation('?locale=pseudo', false)).toBe(false);
    expect(isPseudoLocaleEnabled()).toBe(false);

    expect(applyPseudoLocaleFromLocation('?locale=pseudo', true)).toBe(true);
    expect(isPseudoLocaleEnabled()).toBe(true);
  });

  it('notifies subscribers when toggled', () => {
    const events: boolean[] = [];
    const unsubscribe = subscribePseudoLocale((enabled) => events.push(enabled));

    setPseudoLocale(true);
    setPseudoLocale(false);
    unsubscribe();

    expect(events).toEqual([true, false]);
    expect(isPseudoLocaleEnabled()).toBe(false);
  });

  it('keeps dates and numbers on the English formatting locale while active', () => {
    useLocaleStore.setState({ formattingLocale: 'de-DE' });
    setPseudoLocale(true);
    expect(useLocaleStore.getState().formattingLocale).toBe('en-US');

    useLocaleStore.getState().setFormattingLocale('de-DE');
    expect(useLocaleStore.getState().formattingLocale).toBe('en-US');

    setPseudoLocale(false);
    expect(useLocaleStore.getState().formattingLocale).toBe('de-DE');
  });
});
