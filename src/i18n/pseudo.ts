// Dev-only pseudo-locale (issue #515).
//
// This module is imported dynamically only behind `import.meta.env.DEV`
// guards (see main.tsx, I18nProvider.tsx and DevPanel.tsx). Vite replaces
// `import.meta.env.DEV` with `false` in production builds, so the transform,
// the `?locale=pseudo` parser, and the DevPanel control are never emitted
// there — CI enforces that with `npm run check:dist`.
//
// Pseudo messages are generated at runtime from the English catalogue:
// ASCII letters get accents, ~35% padding is appended, and the whole message
// is wrapped in brackets while ICU placeholders, plural/select syntax, `#`
// and rich-text tags are preserved verbatim.
import { loadMessages, type Messages } from './index';
import { useLocaleStore } from '../store/locale-store';
import type { AppLocale } from './format';

export const PSEUDO_LOCALE_PARAM = 'pseudo';

// This exact alphabet is also a marker scanned by
// scripts/check-dist-no-mocks.mjs to prove the module is absent from dist/.
const ACCENT_FROM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const ACCENT_TO =
  'ÅƁÇÐÉƑĜĤÎĴĶĻṀÑÖÞǪŔŜŢÛṼŴẊÝŽåƀçðéƒĝĥîĵķļɱñöþǫŕŝţûṽŵẋýž';
const ACCENTS: Record<string, string> = {};
for (let i = 0; i < ACCENT_FROM.length; i += 1) {
  ACCENTS[ACCENT_FROM[i]] = ACCENT_TO[i] ?? ACCENT_FROM[i];
}

const PADDING_RATIO = 0.35;
const PADDING_CHAR = '~';
const TAG_PATTERN = /^<\/?[A-Za-z][\w:-]*(?:\s[^<>]*?)?\/?>/;

interface TransformState {
  /** Length of the human-readable text that was accented. */
  textLength: number;
}

function accentText(text: string, state: TransformState): string {
  state.textLength += text.length;
  let out = '';
  for (const char of text) {
    out += ACCENTS[char] ?? char;
  }
  return out;
}

/** Index of the matching `}` for the `{` at `start`, or -1 if unbalanced. */
function findMatchingBrace(input: string, start: number): number {
  let depth = 0;
  for (let i = start; i < input.length; i += 1) {
    const char = input[i];
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Index of the first `target` in `input` outside any nested braces, or -1. */
function findTopLevelChar(input: string, target: string): number {
  let depth = 0;
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (char === '{') depth += 1;
    else if (char === '}') depth -= 1;
    else if (depth === 0 && char === target) return i;
  }
  return -1;
}

/**
 * Transform the branch bodies of an ICU plural/select block. Selectors
 * (`one`, `other`, `=0`, `offset:1`, ...) and punctuation stay untouched;
 * each `{ ... }` branch body is transformed recursively so nested ICU
 * arguments and rich-text tags keep working.
 */
function transformBranches(input: string, state: TransformState): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    const char = input[i];
    if (char !== '{') {
      out += char;
      i += 1;
      continue;
    }
    const end = findMatchingBrace(input, i);
    if (end === -1) {
      out += char;
      i += 1;
      continue;
    }
    const body = input.slice(i + 1, end);
    out += `{${transformSegment(body, state)}}`;
    i = end + 1;
  }
  return out;
}

function transformIcuBlock(block: string, state: TransformState): string {
  const inner = block.slice(1, -1);
  const firstComma = findTopLevelChar(inner, ',');
  if (firstComma === -1) {
    // Simple placeholder: {name}
    return block;
  }

  const name = inner.slice(0, firstComma);
  const afterFirst = inner.slice(firstComma + 1);
  const secondComma = findTopLevelChar(afterFirst, ',');
  const typeRaw = secondComma === -1 ? afterFirst : afterFirst.slice(0, secondComma);
  const type = typeRaw.trim();

  if (type === 'plural' || type === 'select' || type === 'selectordinal') {
    if (secondComma === -1) return block;
    const branches = afterFirst.slice(secondComma + 1);
    return `{${name},${typeRaw},${transformBranches(branches, state)}}`;
  }

  // Typed argument ({count, number}, {date, date, short}, ...): keep intact.
  return block;
}

function transformSegment(input: string, state: TransformState): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    const char = input[i];

    if (char === '{') {
      const end = findMatchingBrace(input, i);
      if (end === -1) {
        out += accentText(char, state);
        i += 1;
        continue;
      }
      out += transformIcuBlock(input.slice(i, end + 1), state);
      i = end + 1;
      continue;
    }

    if (char === '<') {
      const tag = TAG_PATTERN.exec(input.slice(i));
      if (tag) {
        out += tag[0];
        i += tag[0].length;
        continue;
      }
    }

    // `#` is ICU syntax inside plural branches, not copy.
    if (char === '#') {
      out += char;
      i += 1;
      continue;
    }

    let end = i + 1;
    while (end < input.length) {
      const next = input[end];
      if (next === '{' || next === '#' || next === '<') break;
      end += 1;
    }
    out += accentText(input.slice(i, end), state);
    i = end;
  }
  return out;
}

/**
 * Transform one English ICU message into a pseudo-locale message:
 * `Sign in` → `[Ŝîĝñ îñ ~~~]`.
 *
 * Accented text is followed by ~35% of characters as `~` padding, and the
 * whole message is enclosed in brackets. Placeholders (`{name}`,
 * `{count, number}`), plural/select keywords and branch selectors, `#`, and
 * rich-text tags (`<strong>`, `</strong>`, `<privacy>`, ...) are preserved
 * exactly.
 */
export function toPseudoMessage(message: string): string {
  if (!message) return message;
  const state: TransformState = { textLength: 0 };
  const transformed = transformSegment(message, state);
  const padding = Math.max(1, Math.ceil(state.textLength * PADDING_RATIO));
  return `[${transformed} ${PADDING_CHAR.repeat(padding)}]`;
}

export function toPseudoMessages(messages: Messages): Messages {
  const pseudo: Messages = {};
  for (const [id, message] of Object.entries(messages)) {
    pseudo[id] = toPseudoMessage(message);
  }
  return pseudo;
}

let pseudoCache: Messages | null = null;

/** Load the English catalogue and transform it once at runtime. */
export async function loadPseudoMessages(): Promise<Messages> {
  if (pseudoCache) return pseudoCache;
  const english = await loadMessages('en');
  pseudoCache = toPseudoMessages(english);
  return pseudoCache;
}

// --- Dev-only selection state -------------------------------------------

type PseudoListener = (enabled: boolean) => void;

let enabled = false;
let previousFormattingLocale: AppLocale | null = null;
let unsubscribeFormatting: (() => void) | null = null;
const listeners = new Set<PseudoListener>();

export function isPseudoLocaleEnabled(): boolean {
  return enabled;
}

export function subscribePseudoLocale(listener: PseudoListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function forceEnglishFormatting(): void {
  if (useLocaleStore.getState().formattingLocale !== 'en-US') {
    useLocaleStore.setState({ formattingLocale: 'en-US' });
  }
}

export function setPseudoLocale(next: boolean): void {
  if (enabled === next) return;
  enabled = next;

  if (enabled) {
    previousFormattingLocale = useLocaleStore.getState().formattingLocale;
    forceEnglishFormatting();
    // Keep dates/numbers on the English formatting locale even if something
    // switches the formatting locale while pseudo mode is active.
    unsubscribeFormatting = useLocaleStore.subscribe((state) => {
      if (enabled && state.formattingLocale !== 'en-US') forceEnglishFormatting();
    });
  } else {
    unsubscribeFormatting?.();
    unsubscribeFormatting = null;
    if (previousFormattingLocale && previousFormattingLocale !== 'en-US') {
      useLocaleStore.setState({ formattingLocale: previousFormattingLocale });
    }
    previousFormattingLocale = null;
  }

  for (const listener of listeners) listener(enabled);
}

export function isPseudoLocaleRequested(search: string): boolean {
  return new URLSearchParams(search).get('locale') === PSEUDO_LOCALE_PARAM;
}

/**
 * Honour `?locale=pseudo` when running a dev build. Production builds never
 * import this module, and `isDev` is a second guard for callers/tests.
 */
export function applyPseudoLocaleFromLocation(
  search: string,
  isDev: boolean = import.meta.env.DEV,
): boolean {
  if (!isDev) return false;
  if (!isPseudoLocaleRequested(search)) return false;
  setPseudoLocale(true);
  return true;
}
