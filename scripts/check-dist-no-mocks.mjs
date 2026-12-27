// Fails (exit 1) if any string that only exists inside src/mocks/** shows
// up in the production bundle in dist/. Run as `npm run check:dist` after
// `npm run build`; wired into CI so mock-mode code can never silently
// ship to production (issue #95).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = join(process.cwd(), 'dist');

// Unique literals from src/mocks/** — one per mock-only module.
const FORBIDDEN_MARKERS = [
  'Mock scenario: forced server error (dev panel)', // mocks/helpers.ts
  'mock-access-token', // mocks/fixtures.ts
  'mock-dev-panel-root', // mocks/setup.ts
  'MOCK API', // mocks/DevPanel.tsx (panel title/pill)
  'mock-router-bridge', // mocks/navigation.ts
  'setupWorker', // msw/browser entry
  'preview-token', // the old production `?previewRole=` fake session
  'previewRole', // mock-only role preview parameter (mocks/roles.ts)
  'TanstackQueryDevtools', // @tanstack/react-query-devtools (issue #476)
  'tsqd-style-devtools-btn', // @tanstack/query-devtools stylesheet (issue #476)
  'Pseudo-locale', // DevPanel dev-only pseudo-locale toggle (issue #515)
  'ÅƁÇÐÉƑĜĤ', // i18n/pseudo.ts accent alphabet (issue #515)
];

// Markers whose fixture already ships today. They are reported as warnings
// until #299's follow-up moves the fixtures into src/mocks/; anything else
// still fails the check, so a new leak is never silent.
const KNOWN_LEAKS = new Set([
  'evelyn.reed@centralpharmacy.org',
  'df_live_a1b2c3d4',
]);

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (/\.(js|css|html)$/.test(entry.name)) yield path;
  }
}

let leaked = false;
let scanned = 0;
const knownSeen = new Set();

for (const file of walk(DIST)) {
  scanned += 1;
  const content = readFileSync(file, 'utf8');
  for (const marker of FORBIDDEN_MARKERS) {
    if (content.includes(marker)) {
      if (KNOWN_LEAKS.has(marker)) {
        knownSeen.add(marker);
        continue;
      }
      leaked = true;
      console.error(`✗ mock marker ${JSON.stringify(marker)} found in ${file}`);
    }
  }
}

if (leaked) {
  console.error(
    '\nDev-only code leaked into the production bundle. Ensure src/mocks/** is only ' +
      'imported behind the `import.meta.env.DEV && VITE_ENABLE_MOCKS` guard and ' +
      'src/devtools/** is only imported behind the `import.meta.env.DEV` guard in src/main.tsx.',
  );
  process.exit(1);
}

for (const marker of knownSeen) {
  console.warn(`! known fixture still shipped (#299): ${JSON.stringify(marker)}`);
}

console.log(`✓ no new mock or devtools code in production bundle (${scanned} files scanned)`);
