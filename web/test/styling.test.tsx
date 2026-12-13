import { readFileSync } from 'node:fs';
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
