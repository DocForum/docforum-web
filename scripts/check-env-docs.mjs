// Checks that every `VITE_*` variable read in `src/` is documented in
// `.env.example` and typed in `src/vite-env.d.ts` (issue #463).
//
// Usage: node scripts/check-env-docs.mjs
// Exits non-zero if any VITE_* name read from src/ is missing from either
// file. BASE_URL and DEV (Vite built-ins) are ignored.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

// --- Read .env.example and extract documented VITE_* names ---------------
const envExample = readFileSync(join(ROOT, '.env.example'), 'utf8');
const documented = new Set();
for (const line of envExample.split('\n')) {
  const match = line.match(/^#?\s*(VITE_[A-Z_]+)/);
  if (match) documented.add(match[1]);
}

// --- Read vite-env.d.ts and extract typed VITE_* names -------------------
const viteEnv = readFileSync(join(ROOT, 'src/vite-env.d.ts'), 'utf8');
const typed = new Set();
for (const match of viteEnv.matchAll(/readonly (VITE_[A-Z_]+)\??:/g)) {
  typed.add(match[1]);
}

// --- Recursively collect .ts/.tsx files under src/ -----------------------
function tsFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...tsFiles(full));
    } else if (/\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const files = tsFiles(join(ROOT, 'src'));

// --- Scan src/ for import.meta.env.VITE_* reads -------------------------
const used = new Set();
for (const file of files) {
  const source = readFileSync(file, 'utf8');
  for (const match of source.matchAll(/import\.meta\.env\.(VITE_[A-Za-z_]+)/g)) {
    used.add(match[1]);
  }
}

// Vite built-ins, never documented in .env.example.
const BUILTINS = new Set(['BASE_URL', 'DEV']);

const missingDocs = [...used].filter((name) => !documented.has(name) && !BUILTINS.has(name));
const missingTypes = [...used].filter((name) => !typed.has(name) && !BUILTINS.has(name));

let failed = false;

if (missingDocs.length > 0) {
  failed = true;
  console.error('Missing from .env.example:');
  for (const name of missingDocs.sort()) {
    console.error(`  - ${name}`);
  }
}

if (missingTypes.length > 0) {
  failed = true;
  console.error('Missing from ImportMetaEnv in src/vite-env.d.ts:');
  for (const name of missingTypes.sort()) {
    console.error(`  - ${name}`);
  }
}

if (failed) {
  console.error(
    '\nAdd each missing variable to .env.example (with a one-line comment) and to ImportMetaEnv in src/vite-env.d.ts (with a doc comment).',
  );
  process.exit(1);
}

console.log(`check-env-docs: ${used.size} VITE_* read(s) in src/, all documented and typed.`);
