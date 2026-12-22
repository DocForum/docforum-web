#!/usr/bin/env node
// CI guard for API contract drift (issue #501).
//
// Matches calls in source code against backend openapi.json paths, reports
// any paths that are referenced in code but missing from the spec, and vice
// versa.  Exits non-zero on any drift so CI fails fast.
//
// Usage:
//   node scripts/check-contract-drift.mjs [--format markdown]
//   node scripts/check-contract-drift.mjs --strict
//
//   --format markdown  output markdown for CI consumption
//   --strict           fail the build on any drift (default: warn only)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'yaml';

const root = fileURLToPath(new URL('..', import.meta.url));
const srcDir = join(root, 'src');
const apiDir = join(root, 'packages', 'api-client', 'openapi');

function fail(message, { markdown = false } = {}) {
  const prefix = markdown ? '✗' : '✗';
  console.error(`${prefix} ${message}`);
  process.exitCode = 1;
}

function warn(message, { markdown = false } = {}) {
  const prefix = markdown ? '⚠' : '⚠';
  console.log(`${prefix} ${message}`);
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. Collect all HTTP paths from the backend OpenAPI spec
// ---------------------------------------------------------------------------

const openapiPath = join(apiDir, 'docforum-core.openapi.yaml');
let openapiSpec;
try {
  const specContent = readFileSync(openapiPath, 'utf8');
  openapiSpec = yaml.parse(specContent);
} catch (error) {
  fail(`Cannot parse ${openapiPath}: ${error.message}`);
}

const specPaths = new Set();
if (openapiSpec?.paths) {
  for (const [path, methods] of Object.entries(openapiSpec.paths)) {
    for (const [method] of Object.entries(methods)) {
      if (['get', 'post', 'patch', 'put', 'delete'].includes(method)) {
        specPaths.add(path);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Collect all paths referenced in source code (via apiFetch calls)
// ---------------------------------------------------------------------------

const sourceFiles = walk(srcDir).filter(
  (file) =>
    /\.(ts|tsx)$/.test(file) &&
    !/\.test\.(ts|tsx)$/.test(file) &&
    !file.includes(`${join('src', 'i18n')}`) &&
    !file.includes('packages'),
);

const referencedPaths = new Set();
const ID_PATTERNS = [
  /apiFetch\(['"`]([^'"`]+)['"]/g,
  /apiFetch\(`([^`]+)`/g,
];

for (const file of sourceFiles) {
  const content = readFileSync(file, 'utf8');
  for (const pattern of ID_PATTERNS) {
    for (const match of content.matchAll(pattern)) {
      const path = match[1].trim();
      // Strip query parameters for key matching
      const keyPath = path.split('?')[0];
      referencedPaths.add(keyPath);
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Detect drift
// ---------------------------------------------------------------------------

const missingFromSpec = [...referencedPaths].filter((p) => !specPaths.has(p)).sort();
const unusedInCode = [...specPaths].filter((p) => !referencedPaths.has(p)).sort();

if (missingFromSpec.length) {
  const items = missingFromSpec.map((p) => `- \`${p}\``).join('\n');
  fail(`Paths referenced in code but missing from OpenAPI spec:\n${items}`);
}

if (unusedInCode.length) {
  const items = unusedInCode.map((p) => `- \`${p}\``).join('\n');
  warn(`Paths in OpenAPI spec but not referenced in code:\n${items}`);
}

// ---------------------------------------------------------------------------
// 4. Output format
// ---------------------------------------------------------------------------

if (process.exitCode === 0) {
  if (process.argv.includes('--format markdown')) {
    console.log('## API Contract Drift Report');
    console.println();
    console.log(`- **Paths referenced in code:** ${referencedPaths.size}`);
    console.log(`- **Paths in OpenAPI spec:** ${specPaths.size}`);
    if (missingFromSpec.length === 0 && unusedInCode.length === 0) {
      console.log('✓ No drift detected — all code paths match the spec.');
    } else {
      if (missingFromSpec.length) {
        console.log(`\n### Missing from spec\n${missingFromSpec.map((p) => `- \`${p}\``).join('\n')}`);
      }
      if (unusedInCode.length) {
        console.log(`\n### Unused in code\n${unusedInCode.map((p) => `- \`${p}\``).join('\n')}`);
      }
    }
  } else {
    console.log(`✓ API contract check passed — ${referencedPaths.size} code paths, ${specPaths.size} spec paths.`);
    if (missingFromSpec.length || unusedInCode.length) {
      console.log(
        `  ⚠ ${missingFromSpec.length} paths missing from spec, ${unusedInCode.length} spec paths unused in code.`,
      );
    }
  }
}