#!/usr/bin/env node
// CI guard for CSS custom properties (issue #510).
//
// Collects every custom property declared in a stylesheet (including inside
// @media blocks) or in a TypeScript inline style object, then collects every
// `var(--name)` use under src/. Any use of a name that is not declared is
// reported with its file and line. A baseline of today's unknown names lets
// the check pass now and fails only when a new name appears or an existing
// unknown name is reused somewhere new.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleUrl = import.meta.url;
const root = moduleUrl.startsWith('file:') ? fileURLToPath(new URL('..', moduleUrl)) : process.cwd();
const srcDir = join(root, 'src');
const baselinePath = join(root, 'scripts', 'css-tokens-baseline.json');
const DEFAULT_REASON = 'Legacy unknown token; pending token-name cleanup (issue #511).';

/** Replace CSS comments with spaces while keeping newlines and offsets intact. */
export function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
}

/** Replace JS line and block comments with spaces, preserving offsets. */
export function stripJsComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/[^\n]*/g, (match, prefix) => prefix + ' '.repeat(match.length - prefix.length));
}

function lineAt(source, index) {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i += 1) {
    if (source[i] === '\n') line += 1;
  }
  return line;
}

/** Names of custom properties declared in a CSS file. */
export function collectCssDeclarations(css) {
  const clean = stripCssComments(css);
  const names = new Set();
  for (const match of clean.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
    names.add(match[1]);
  }
  return names;
}

/** Names of custom properties declared in a TypeScript style object or setProperty call. */
export function collectStyleDeclarations(source) {
  const clean = stripJsComments(source);
  const names = new Set();
  for (const match of clean.matchAll(/(['"`])(--[a-zA-Z0-9_-]+)\1\s*:/g)) {
    names.add(match[2]);
  }
  for (const match of clean.matchAll(/setProperty\(\s*(['"`])(--[a-zA-Z0-9_-]+)\1/g)) {
    names.add(match[2]);
  }
  return names;
}

/** Every `var(--name)` use, including nested fallbacks, with line numbers. */
export function collectVarUses(source, { isCss = false } = {}) {
  const clean = isCss ? stripCssComments(source) : stripJsComments(source);
  const uses = [];
  for (const match of clean.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)) {
    uses.push({ name: match[1], line: lineAt(clean, match.index ?? 0) });
  }
  return uses;
}

function listSourceFiles(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listSourceFiles(path));
    else if (
      /\.(?:css|ts|tsx)$/.test(entry.name) &&
      !/\.(?:test|spec)\.(?:ts|tsx)$/.test(entry.name) &&
      !/\.d\.ts$/.test(entry.name)
    ) {
      files.push(path);
    }
  }
  return files;
}

/** Analyse every source file and return declared names and unknown uses. */
export function analyzeProject(directory = srcDir) {
  const defined = new Set();
  const rawUses = [];
  for (const file of listSourceFiles(directory)) {
    const source = readFileSync(file, 'utf8');
    const isCss = file.endsWith('.css');
    if (isCss) {
      for (const name of collectCssDeclarations(source)) defined.add(name);
    } else {
      for (const name of collectStyleDeclarations(source)) defined.add(name);
    }
    for (const use of collectVarUses(source, { isCss })) {
      rawUses.push({ ...use, file: relative(root, file).split('\\').join('/') });
    }
  }
  const unknown = rawUses
    .filter((use) => !defined.has(use.name))
    .sort((a, b) => a.name.localeCompare(b.name) || a.file.localeCompare(b.file) || a.line - b.line);
  return { defined, uses: rawUses, unknown };
}

function groupUnknown(unknown) {
  const grouped = new Map();
  for (const use of unknown) {
    if (!grouped.has(use.name)) grouped.set(use.name, new Map());
    const files = grouped.get(use.name);
    files.set(use.file, (files.get(use.file) ?? 0) + 1);
  }
  return grouped;
}

export function loadBaseline(path = baselinePath) {
  if (!existsSync(path)) return { unknownTokens: {} };
  const parsed = JSON.parse(readFileSync(path, 'utf8'));
  if (!parsed || typeof parsed.unknownTokens !== 'object') return { unknownTokens: {} };
  return parsed;
}

export function buildBaseline(unknown, previous = { unknownTokens: {} }) {
  const grouped = groupUnknown(unknown);
  const unknownTokens = {};
  for (const name of [...grouped.keys()].sort()) {
    const files = Object.fromEntries([...grouped.get(name).entries()].sort(([a], [b]) => a.localeCompare(b)));
    const reason = previous.unknownTokens?.[name]?.reason || DEFAULT_REASON;
    unknownTokens[name] = { reason, files };
  }
  return { unknownTokens };
}

/** Compare current unknown uses against the baseline; return human-readable failures. */
export function checkAgainstBaseline(unknown, baseline) {
  const grouped = groupUnknown(unknown);
  const allowed = baseline.unknownTokens ?? {};
  const failures = [];
  for (const [name, files] of grouped) {
    const entry = allowed[name];
    if (!entry) {
      for (const use of unknown.filter((item) => item.name === name)) {
        failures.push(`${use.file}:${use.line} uses undefined custom property ${name}`);
      }
      continue;
    }
    for (const [file, count] of files) {
      const allowedCount = entry.files?.[file] ?? 0;
      if (allowedCount === 0) {
        for (const use of unknown.filter((item) => item.name === name && item.file === file)) {
          failures.push(`${use.file}:${use.line} reuses baseline unknown property ${name} in a new file`);
        }
      } else if (count > allowedCount) {
        const extra = unknown.filter((item) => item.name === name && item.file === file).slice(allowedCount);
        for (const use of extra) {
          failures.push(
            `${use.file}:${use.line} uses ${name} more often than the baseline allows (${count} > ${allowedCount})`,
          );
        }
      }
    }
  }
  return failures;
}

function main() {
  const update = process.argv.includes('--update-baseline');
  const { defined, uses, unknown } = analyzeProject();
  const baseline = loadBaseline();

  if (update) {
    const next = buildBaseline(unknown, baseline);
    writeFileSync(baselinePath, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`Baseline updated: ${Object.keys(next.unknownTokens).length} unknown token names.`);
    return;
  }

  const failures = checkAgainstBaseline(unknown, baseline);
  if (failures.length > 0) {
    console.error('CSS custom property check failed:');
    for (const failure of failures) console.error(`  - ${failure}`);
    console.error('\nDefine the token in src/styles/global.css (all three themes when it is a colour),');
    console.error('or fix the misspelt name. Do not add new names to the baseline.');
    process.exit(1);
  }

  const allowed = Object.keys(baseline.unknownTokens ?? {}).length;
  console.log(
    `✓ CSS custom property check passed (${uses.length} uses, ${defined.size} declared, ${allowed} baselined unknown names)`,
  );
}

if (process.argv[1] && moduleUrl.startsWith('file:') && fileURLToPath(moduleUrl) === process.argv[1]) {
  main();
}
