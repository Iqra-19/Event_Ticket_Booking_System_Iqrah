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
