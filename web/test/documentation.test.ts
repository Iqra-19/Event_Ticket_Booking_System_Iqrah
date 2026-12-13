import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

// Every non-test TypeScript or TSX source file under src, found recursively.
function sourceFiles(directory = ''): string[] {
  return readdirSync(resolve(process.cwd(), 'src', directory), { withFileTypes: true }).flatMap((entry) => {
    const path = directory ? `${directory}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

it('Evently documentation T009 gives every web source file a header comment stating its purpose', () => {
  const missing = sourceFiles().filter((file) => {
    const source = readFileSync(resolve(process.cwd(), 'src', file), 'utf8').trimStart();
    // A header is a leading line or block comment with at least a short sentence of explanation.
    return !/^(?:\/\/[^\n]{20,}|\/\*\*?[\s\S]{20,}?\*\/)/.test(source);
  });
  expect(missing).toEqual([]);
});

it('Evently documentation comments never mention task or requirement IDs', () => {
  const offenders = sourceFiles().filter((file) => {
    const comments = readFileSync(resolve(process.cwd(), 'src', file), 'utf8')
      .split('\n').filter((line) => /^\s*(\/\/|\/\*|\*|--)/.test(line)).join('\n');
    return /\bT\d{3}\b|\bFR-\d+\b|\bTODO\b|\bFIXME\b/.test(comments);
  });
  expect(offenders).toEqual([]);
});
