import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from '../test/render';
import { LocaleSync } from './LocaleSync';
import { useLocaleStore } from '../store/locale-store';

afterEach(() => {
  act(() => {
    useLocaleStore.getState().setPatientLocale('en');
    useLocaleStore.getState().setFormattingLocale('en-US');
  });
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';
});

describe('locale direction switch (#88)', () => {
  it('sets lang and dir from the active locale', () => {
    render(<LocaleSync />);

    expect(document.documentElement.dir).toBe('ltr');

    act(() => {
      useLocaleStore.getState().setPatientLocale('en');
      useLocaleStore.getState().setFormattingLocale('ar-EG');
    });

    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar-EG');

    act(() => {
      useLocaleStore.getState().setPatientLocale('en');
      useLocaleStore.getState().setFormattingLocale('de-DE');
    });

    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('de-DE');
  });
});
