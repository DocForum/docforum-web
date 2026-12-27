import { describe, expect, it } from 'vitest';
import {
  buildBaseline,
  checkAgainstBaseline,
  collectCssDeclarations,
  collectStyleDeclarations,
  collectVarUses,
  stripCssComments,
} from '../../scripts/check-css-tokens.mjs';

describe('check-css-tokens parser', () => {
  it('collects declarations, including inside @media blocks and with comments', () => {
    const css = `
      :root { --space-1: 4px; --color-text: #111; }
      @media (prefers-color-scheme: dark) {
        :root { --color-text: #fff; --color-bg: #000; }
      }
      /* --commented-out: 1rem; */
      .a { --local-token: 2px; }
    `;
    expect([...collectCssDeclarations(css)]).toEqual([
      '--space-1',
      '--color-text',
      '--color-bg',
      '--local-token',
    ]);
  });

  it('collects inline style object keys and setProperty calls in TypeScript', () => {
    const source = `
      const style = { '--bar-height': '42%', "--chart-gap": '8px' };
      element.style.setProperty('--runtime-width', '10px');
    `;
    expect([...collectStyleDeclarations(source)]).toEqual([
      '--bar-height',
      '--chart-gap',
      '--runtime-width',
    ]);
  });

  it('collects uses with fallbacks and nested var() calls', () => {
    const css = `
      .a { color: var(--color-text, #111); }
      .b { background: var(--color-surface, var(--color-bg, white)); }
      .c { gap: var(--space-2) var( --space-3 ); }
    `;
    expect(collectVarUses(css, { isCss: true })).toEqual([
      { name: '--color-text', line: 2 },
      { name: '--color-surface', line: 3 },
      { name: '--color-bg', line: 3 },
      { name: '--space-2', line: 4 },
      { name: '--space-3', line: 4 },
    ]);
  });

  it('ignores var() uses inside CSS comments but keeps line numbers', () => {
    const css = `/* var(--invented) */\n.a { color: var(--space-1); }`;
    expect(stripCssComments(css).split('\n')).toHaveLength(2);
    expect(collectVarUses(css, { isCss: true })).toEqual([{ name: '--space-1', line: 2 }]);
  });

  it('collects var() uses from inline style strings in TSX', () => {
    const source = `<div style={{ gap: 'var(--space-2)', borderColor: 'var(--border, red)' }} />`;
    expect(collectVarUses(source).map((use) => use.name)).toEqual(['--space-2', '--border']);
  });

  it('treats a property set in a style object as defined', () => {
    const css = `.chart { height: var(--bar-height); color: var(--bar-colour); }`;
    const defined = new Set([
      ...collectCssDeclarations(css),
      ...collectStyleDeclarations(`const s = { '--bar-height': '50%' };`),
    ]);
    const unknown = collectVarUses(css, { isCss: true }).filter((use) => !defined.has(use.name));
    expect(unknown).toEqual([{ name: '--bar-colour', line: 1 }]);
  });

  it('passes when unknown uses match the baseline, and fails on new names or new places', () => {
    const baseline = buildBaseline(
      [{ name: '--muted', file: 'src/a.css', line: 1 }],
      { unknownTokens: { '--muted': { reason: 'legacy', files: {} } } },
    );
    expect(baseline.unknownTokens['--muted']).toEqual({
      reason: 'legacy',
      files: { 'src/a.css': 1 },
    });
    expect(checkAgainstBaseline([{ name: '--muted', file: 'src/a.css', line: 4 }], baseline)).toEqual([]);
    expect(
      checkAgainstBaseline(
        [
          { name: '--muted', file: 'src/a.css', line: 4 },
          { name: '--muted', file: 'src/a.css', line: 9 },
        ],
        baseline,
      ),
    ).toHaveLength(1);
    expect(
      checkAgainstBaseline(
        [
          { name: '--muted', file: 'src/a.css', line: 4 },
          { name: '--muted', file: 'src/b.css', line: 2 },
        ],
        baseline,
      ),
    ).toHaveLength(1);
    expect(checkAgainstBaseline([{ name: '--space-7', file: 'src/b.css', line: 2 }], baseline)).toEqual([
      'src/b.css:2 uses undefined custom property --space-7',
    ]);
  });
});
