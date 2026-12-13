import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

// Tests run from web/, so source paths resolve against the working directory.
const source = (path: string) => readFileSync(resolve(process.cwd(), 'src', path), 'utf8');

// Files whose styling has moved to Tailwind utilities. Each migration task adds its files here.
const migrated: string[] = [
  'layouts/AuthLayout.tsx',
  'layouts/SignedInLayout.tsx',
  'components/EventlyWordmark.tsx',
  'pages/Login.tsx',
  'pages/Registration.tsx',
  'components/CatalogFilters.tsx',
  'components/CatalogResults.tsx',
  'components/EventCard.tsx',
  'pages/Events.tsx',
  'pages/Dashboard.tsx',
  'components/EventBooking.tsx',
  'components/BookingRow.tsx',
  'pages/MyBookings.tsx',
  'pages/ManageEvents.tsx',
  'pages/EventCreatePage.tsx',
  'components/EventDetailsForm.tsx',
  'components/EventInventoryForm.tsx',
  'components/EventAdminGate.tsx',
  'components/EventAccessDenied.tsx',
];

const paletteTokens = [
  'plum', 'violet', 'violet-dark', 'lavender', 'ink', 'muted', 'line', 'line-strong', 'tint',
  'success', 'success-tint', 'danger', 'danger-dark', 'danger-tint',
];

it('Evently styling T001 defines the Evently palette and radii as Tailwind theme tokens', () => {
  const css = source('index.css');
  const theme = /@theme\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  for (const token of paletteTokens) expect(theme, `--color-${token}`).toMatch(new RegExp(`--color-${token}:\\s*#[0-9a-f]{3,8};`, 'i'));
  for (const token of ['control', 'card', 'panel']) expect(theme, `--radius-${token}`).toMatch(new RegExp(`--radius-${token}:\\s*[\\d.]+rem;`));
});

it('Evently styling T001 keeps migrated files free of custom evently- classes', () => {
  for (const file of migrated) expect(source(file), file).not.toMatch(/evently-/);
});

// Every non-test source file under src, found recursively.
function sourceFiles(directory = ''): string[] {
  return readdirSync(resolve(process.cwd(), 'src', directory), { withFileTypes: true }).flatMap((entry) => {
    const path = directory ? `${directory}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

it('Evently styling T007 leaves no custom evently- class names in any source file', () => {
  for (const file of sourceFiles()) expect(source(file), file).not.toMatch(/evently-/);
});

it('Evently styling T007 limits index.css to the Tailwind import, theme tokens and base rules', () => {
  const css = source('index.css').replace(/\/\*[\s\S]*?\*\//g, '');
  expect(css).not.toMatch(/evently-/);
  // Walk top-level statements: at-rules and rule blocks, tracking brace depth.
  const statements: string[] = [];
  let depth = 0;
  let current = '';
  for (const character of css) {
    current += character;
    if (character === '{') depth += 1;
    if (character === '}') depth -= 1;
    if ((character === ';' && depth === 0) || (character === '}' && depth === 0)) {
      statements.push(current.trim());
      current = '';
    }
  }
  for (const statement of statements.filter(Boolean)) {
    expect(statement, 'allowed top-level rule').toMatch(/^(@import 'tailwindcss';|@theme \{|@layer base \{)/);
  }
});

it('Evently styling T007 keeps the base layer to the keyboard focus outline', () => {
  const css = source('index.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const base = /@layer base\s*\{([\s\S]*)\}\s*$/.exec(css)?.[1] ?? '';
  const selectors = [...base.matchAll(/([^{}]+)\{/g)].map((match) => match[1].trim());
  expect(selectors).toEqual([':focus-visible']);
});
