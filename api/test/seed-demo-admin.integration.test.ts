import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { compare } from 'bcryptjs';
import { parse } from 'dotenv';
import { expect, test } from 'vitest';
import { createAuthFixtures } from './support/auth-fixtures.ts';

const exec = promisify(execFile);
const entry = fileURLToPath(new URL('../src/seed-demo-admin.ts', import.meta.url));

async function runSeed(testUrl: string | undefined, details: { name: string; email: string; password: string }) {
  return exec(process.execPath, ['--import', 'tsx', entry], {
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: '',
      TEST_DATABASE_URL: testUrl,
      DEMO_ADMIN_NAME: details.name,
      DEMO_ADMIN_EMAIL: details.email,
      DEMO_ADMIN_PASSWORD: details.password,
    },
    timeout: 10_000,
  }).then(({ stdout }) => ({ ok: true, message: stdout.trim() }), () => ({ ok: false }));
}

test('T019 provisions an admin from environment-supplied details', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();
  const password = 'Synthetic demo admin passphrase';
  try {
    const seeded = await runSeed(TEST_DATABASE_URL, { name: '  Demo Admin  ', email: ` ${email.toUpperCase()} `, password });
    expect(seeded).toEqual({ ok: true, message: 'Demo admin created.' });
    const { rows } = await fixtures.pool.query<{ name: string; role: string; password_hash: string }>(
      'SELECT name, role, password_hash FROM users WHERE email = $1', [email],
    );
    expect(rows).toEqual([{ name: 'Demo Admin', role: 'admin', password_hash: expect.any(String) }]);
    expect(await compare(password, rows[0].password_hash)).toBe(true);
  } finally {
    await fixtures.close();
  }
}, 20_000);

test('T019 preserves an existing demo admin on a repeated seed', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();
  const original = { name: 'Demo Admin', email, password: 'Synthetic demo admin passphrase' };
  try {
    expect((await runSeed(TEST_DATABASE_URL, original)).ok).toBe(true);
    const rows = () => fixtures.pool.query('SELECT id, name, role, password_hash FROM users WHERE email = $1', [email]);
    const before = await rows();
    const repeated = await runSeed(TEST_DATABASE_URL, { ...original, name: 'Different Admin', password: 'Different synthetic passphrase' });
    expect((await rows()).rows).toEqual(before.rows);
    expect(repeated).toEqual({ ok: true, message: 'Demo admin already exists.' });
  } finally {
    await fixtures.close();
  }
}, 20_000);

test.each(['existing customer', 'invalid input'])('T019 refuses %s without creating an admin', async (scenario) => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();
  try {
    if (scenario === 'existing customer') {
      await fixtures.pool.query("INSERT INTO users (name, email, password_hash, role) VALUES ('Original Customer', $1, 'fixture-hash', 'customer')", [email]);
    }
    const rows = () => fixtures.pool.query('SELECT id, name, role, password_hash FROM users WHERE email = $1', [email]);
    const before = await rows();
    const seeded = await runSeed(TEST_DATABASE_URL, {
      name: 'Demo Admin', email, password: scenario === 'invalid input' ? 'short' : 'Synthetic demo admin passphrase',
    });
    expect(seeded).toEqual({ ok: false });
    expect((await rows()).rows).toEqual(before.rows);
  } finally {
    await fixtures.close();
  }
}, 20_000);
