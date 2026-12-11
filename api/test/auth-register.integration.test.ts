import { readFileSync } from 'node:fs';
import { compare } from 'bcryptjs';
import { parse } from 'dotenv';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { createAuthFixtures } from './support/auth-fixtures.ts';

test('T002 registers a customer and stores a matching password hash', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();
  const name = 'Test Customer';
  const password = 'Synthetic registration password';

  try {
    const response = await request(createApp(fixtures.pool)).post('/api/auth/register').send({
      name: `  ${name}  `,
      email: `  ${email.toUpperCase()}  `,
      password,
    });

    expect(response.status).toBe(201);
    const user = { id: expect.any(String), name, email, role: 'customer' };
    expect(response.body).toEqual({ user });

    const result = await fixtures.pool.query<{ password_hash: string }>(
      'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
      [email],
    );
    expect(result.rows).toEqual([{ ...response.body.user, password_hash: expect.any(String) }]);

    const { password_hash: passwordHash } = result.rows[0];
    expect(passwordHash).not.toBe(password);
    expect(await compare(password, passwordHash)).toBe(true);
    expect(response.text).not.toContain(password);
    expect(response.text).not.toContain(passwordHash);
  } finally {
    await fixtures.close();
  }
}, 20_000);
