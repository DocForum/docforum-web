export function stripCssComments(css: string): string;
export function stripJsComments(source: string): string;
export function collectCssDeclarations(css: string): Set<string>;
export function collectStyleDeclarations(source: string): Set<string>;
export function collectVarUses(source: string, options?: { isCss?: boolean }): { name: string; line: number }[];
export function analyzeProject(directory?: string): {
  defined: Set<string>;
  uses: { name: string; line: number; file: string }[];
  unknown: { name: string; line: number; file: string }[];
};
export function loadBaseline(path?: string): {
  unknownTokens: Record<string, { reason: string; files: Record<string, number> }>;
};
export function buildBaseline(
  unknown: { name: string; file: string; line?: number }[],
  previous?: { unknownTokens: Record<string, { reason: string; files: Record<string, number> }> },
): { unknownTokens: Record<string, { reason: string; files: Record<string, number> }> };
export function checkAgainstBaseline(
  unknown: { name: string; file: string; line: number }[],
  baseline: { unknownTokens: Record<string, { reason: string; files: Record<string, number> }> },
): string[];
