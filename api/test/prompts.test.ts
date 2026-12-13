import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { expect, it } from 'vitest';

// The AI history lives at the repository root. Tests run from api/, so it is one level up.
const promptsDirectory = resolve(process.cwd(), '..', 'prompts');

function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}

const sessions = files(promptsDirectory).filter((path) => path.endsWith('.jsonl'));
const readIndex = () => readFileSync(join(promptsDirectory, 'README.md'), 'utf8');

// Folders whose files were redacted for database identifiers as well as credentials.
const redactedFolders = ['claude-code', 'codex'];

it('Submission T003 keeps every exported session as valid JSON lines', () => {
  expect(sessions.length).toBeGreaterThan(0);
  for (const path of sessions) {
    const lines = readFileSync(path, 'utf8').split('\n').filter((line) => line.trim() !== '');
    for (const [index, line] of lines.entries()) {
      expect(() => JSON.parse(line), `${relative(promptsDirectory, path)} line ${index + 1}`).not.toThrow();
    }
  }
});

it('Submission T003 leaves no tokens or connection strings with passwords in any session', () => {
  const jwt = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/;
  // A connection string with a password in it, ignoring the placeholder hosts used in documentation.
  const connectionWithPassword =
    /postgres(?:ql)?:\/\/[^\s"'@/:\\]+:[^\s"'@/\\]+@(?!(?:[^\s"'/]*\.(?:invalid|example|test)|localhost|127\.0\.0\.1|host|HOST)\b)/;
  for (const path of sessions) {
    const text = readFileSync(path, 'utf8');
    expect(text, relative(promptsDirectory, path)).not.toMatch(jwt);
    expect(text, relative(promptsDirectory, path)).not.toMatch(connectionWithPassword);
  }
});

it('Submission T003 leaves no database endpoint names or personal emails in the redacted exports', () => {
  const endpoint = /ep-[a-z]+-[a-z]+-[a-z0-9]{8}/;
  // Anchored on the domain so the scan stays fast on multi-megabyte files. A bare mention of a domain such as
  // "@gmail.com" in prose is fine. It only counts as an address when an address character comes right before the @.
  const personalDomain = /@(?:gmail|outlook|yahoo|tntra)\./gi;
  const hasAddress = (text: string) =>
    [...text.matchAll(personalDomain)].some((match) => /[A-Za-z0-9._%+-]/.test(text[match.index - 1] ?? ''));
  const exported = sessions.filter((path) => redactedFolders.some((folder) => relative(promptsDirectory, path).startsWith(folder)));
  expect(exported.length).toBeGreaterThan(0);
  for (const path of exported) {
    const text = readFileSync(path, 'utf8');
    expect(text, relative(promptsDirectory, path)).not.toMatch(endpoint);
    expect(hasAddress(text), relative(promptsDirectory, path)).toBe(false);
  }
}, 20_000);

it('Submission T003 lists every session folder in the index', () => {
  const index = readIndex();
  const folders = new Set(sessions.map((path) => relative(promptsDirectory, path).split('/').slice(0, -1).join('/')));
  for (const folder of folders) {
    // Delegated agent files sit in a subfolder of an indexed folder, so the parent folder entry covers them.
    const indexed = folder.replace(/\/subagents$/, '');
    expect(index, `index entry for ${indexed}`).toContain(`${indexed}/`);
  }
});
