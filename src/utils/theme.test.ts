import { afterEach, describe, expect, it } from 'vitest';
import { applyStoredTheme, setTheme, THEME_STORAGE_KEY, type ThemeName } from './theme';

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>();

  get length(): number {
    return this.values.size;
  }

  clear(): void {
    this.values.clear();
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

class ThrowingStorage extends MemoryStorage {
  override getItem(): string | null {
    throw new Error('Storage is unavailable.');
  }

  override setItem(): void {
    throw new Error('Storage is read-only.');
  }
}

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

describe('applyStoredTheme', () => {
  it('leaves data-theme unset when no theme is stored', () => {
    const storage = new MemoryStorage();

    applyStoredTheme(storage);

    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it.each<ThemeName>(['light', 'dark', 'high-contrast'])(
    'applies the stored %s theme',
    (theme) => {
      const storage = new MemoryStorage();
      storage.setItem(THEME_STORAGE_KEY, theme);

      applyStoredTheme(storage);

      expect(document.documentElement.dataset.theme).toBe(theme);
    },
  );

  it('leaves data-theme untouched for an invalid stored value', () => {
    const storage = new MemoryStorage();
    storage.setItem(THEME_STORAGE_KEY, 'sepia');
    document.documentElement.dataset.theme = 'dark';

    applyStoredTheme(storage);

    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('does not throw and leaves data-theme untouched when getItem throws', () => {
    document.documentElement.dataset.theme = 'high-contrast';

    expect(() => applyStoredTheme(new ThrowingStorage())).not.toThrow();

    expect(document.documentElement.dataset.theme).toBe('high-contrast');
  });
});

describe('setTheme', () => {
  it('persists the choice and applies it to the document', () => {
    const storage = new MemoryStorage();

    setTheme('dark', storage);

    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('does not throw and still applies the choice when setItem throws', () => {
    expect(() => setTheme('high-contrast', new ThrowingStorage())).not.toThrow();

    expect(document.documentElement.dataset.theme).toBe('high-contrast');
  });
});
