import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve(process.cwd(), 'scripts', 'check-stellar-boundary.mjs');
const fixtures: string[] = [];

function fixture(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'stellar-boundary-'));
  fixtures.push(dir);
  for (const [name, contents] of Object.entries(files)) {
    writeFileSync(join(dir, name), contents, 'utf8');
  }
  return dir;
}

function runCheck(sourceRoot: string) {
  return spawnSync(process.execPath, [script, sourceRoot], { encoding: 'utf8' });
}

afterEach(() => {
  for (const dir of fixtures.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('check-stellar-boundary', () => {
  it('exits non-zero on a forbidden Stellar SDK import', () => {
    const root = fixture({
      'bad.ts': "import { Horizon } from '@stellar/stellar-sdk';\nexport const client = Horizon;\n",
    });

    const result = runCheck(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('a direct Stellar SDK import');
  });

  it('exits non-zero on a direct Horizon/Soroban/RPC URL', () => {
    const root = fixture({
      'bad.ts': "export const url = 'https://horizon-testnet.stellar.org';\n",
    });

    const result = runCheck(root);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('a direct Stellar network URL');
  });

  it('allows the block-explorer URL used by explorer.ts', () => {
    const root = fixture({
      'explorer.ts':
        "const EXPLORER_BASE_URL = 'https://testnet.stellar.expert/explorer/public';\nexport const base = EXPLORER_BASE_URL;\n",
    });

    const result = runCheck(root);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('passed');
  });
});
