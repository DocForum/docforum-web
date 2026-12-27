#!/usr/bin/env node
// Contract drift report (issue #501).
//
// Compares the HTTP paths referenced by `apiFetch` calls in src/ against the
// paths in the vendored docforum-core OpenAPI spec. Warn-only by default;
// pass --strict to fail the build on paths missing from the spec.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'yaml';

const root = fileURLToPath(new URL('..', import.meta.url));
const srcDir = join(root, 'src');
const openapiPath = join(root, 'packages', 'api-client', 'openapi', 'docforum-core.openapi.yaml');
const strict = process.argv.includes('--strict');
const markdown = process.argv.includes('--format') && process.argv.includes('markdown');

function normalizePath(path) {
  return path
    .split('?')[0]
    .replace(/\$\{[^}]*\}/g, '{}')
    .replace(/\{[^/}]*\}/g, '{}')
    .replace(/:[A-Za-z_][\w]*/g, '{}')
    .replace(/\/+$/, '');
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

// 1. Collect paths from the backend OpenAPI spec.
const specPaths = new Set();
try {
  const spec = yaml.parse(readFileSync(openapiPath, 'utf8'));
  for (const [path, methods] of Object.entries(spec?.paths ?? {})) {
    for (const method of Object.keys(methods ?? {})) {
      if (['get', 'post', 'patch', 'put', 'delete'].includes(method.toLowerCase())) {
        specPaths.add(normalizePath(path));
      }
    }
  }
} catch (error) {
  console.error(`✗ Cannot parse ${openapiPath}: ${error.message}`);
  if (strict) process.exitCode = 1;
}

// 2. Collect paths referenced by apiFetch calls in source code.
const sourceFiles = walk(srcDir).filter(
  (file) => /\.(ts|tsx)$/.test(file) && !/\.test\.(ts|tsx)$/.test(file),
);
const patterns = [
  /apiFetch(?:<[^>]*>)?\(\s*['"]([^'"]+)['"]/g,
  /apiFetch(?:<[^>]*>)?\(\s*`([^`]+)`/g,
];
const referencedPaths = new Set();
for (const file of sourceFiles) {
  const content = readFileSync(file, 'utf8');
  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern)) {
      referencedPaths.add(normalizePath(match[1].trim()));
    }
  }
}

// 3. Diff and report.
const missingFromSpec = [...referencedPaths].filter((p) => !specPaths.has(p)).sort();
const unusedInCode = [...specPaths].filter((p) => !referencedPaths.has(p)).sort();

if (markdown) {
  console.log('## API Contract Drift Report');
  console.log(`- Paths referenced in code: ${referencedPaths.size}`);
  console.log(`- Paths in OpenAPI spec: ${specPaths.size}`);
  if (!missingFromSpec.length && !unusedInCode.length) {
    console.log('✓ No drift detected — all code paths match the spec.');
  } else {
    if (missingFromSpec.length) {
      console.log('\n### Missing from spec');
      for (const p of missingFromSpec) console.log(`- \`${p}\``);
    }
    if (unusedInCode.length) {
      console.log('\n### In spec but unused in code');
      for (const p of unusedInCode) console.log(`- \`${p}\``);
    }
  }
} else {
  if (missingFromSpec.length) {
    console.log(`⚠ Paths referenced in code but missing from the OpenAPI spec (${missingFromSpec.length}):`);
    for (const p of missingFromSpec) console.log(`  - ${p}`);
  }
  if (unusedInCode.length) {
    console.log(`⚠ Paths in the OpenAPI spec but not referenced in code (${unusedInCode.length}):`);
    for (const p of unusedInCode) console.log(`  - ${p}`);
  }
  if (!missingFromSpec.length && !unusedInCode.length) {
    console.log(`✓ API contract check passed — ${referencedPaths.size} code paths match the spec.`);
  }
}

console.log('\nWarn-only unless --strict is passed (issue #301).');
if (strict && missingFromSpec.length) process.exitCode = 1;
