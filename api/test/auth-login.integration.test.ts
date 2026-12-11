import { readFileSync } from 'node:fs';
import { compare, getRounds, hash } from 'bcryptjs';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import request from 'supertest';
import { expect, test, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { createAuthFixtures } from './support/auth-fixtures.ts';

vi.mock('bcryptjs', async (importOriginal) => {
  const bcrypt = await importOriginal<typeof import('bcryptjs')>();
  return { ...bcrypt, compare: vi.fn(bcrypt.compare) };
});

test('T009 signs in with the normalized email and returns a one-hour JWT', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();
  const name = 'Sign-in Customer';
  const password = 'Synthetic sign-in password';

  try {
    const passwordHash = await hash(password, 10);
    const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'customer') RETURNING id`,
      [name, email, passwordHash],
    );

    const earliestIssueTime = Math.floor(Date.now() / 1000);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post('/api/auth/login')
      .send({ email: `  ${email.toUpperCase()}  `, password });
    const latestIssueTime = Math.floor(Date.now() / 1000);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ token: expect.any(String), user: { id, name, email, role: 'customer' } });
    expect(response.text).not.toContain(password);
    expect(response.text).not.toContain(passwordHash);

    const { header, payload } = jwt.verify(response.body.token, fixtures.signingSecret, {
      algorithms: ['HS256'],
      complete: true,
    });
    expect(header.alg).toBe('HS256');
    if (typeof payload === 'string' || payload.iat === undefined) throw new Error('JWT is missing its issuance time');
    expect(payload.sub).toBe(id);
    expect(payload.iat).toBeGreaterThanOrEqual(earliestIssueTime);
    expect(payload.iat).toBeLessThanOrEqual(latestIssueTime);
    expect(payload.exp).toBe(payload.iat + 3600);
  } finally {
    await fixtures.close();
  }
}, 20_000);

test('T010 rejects unknown emails and wrong passwords with the same response', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();
  const unknownEmail = fixtures.uniqueEmail();

  try {
    const passwordHash = await hash('Synthetic account password', 10);
    await fixtures.pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'customer')`,
      ['Sign-in Customer', email, passwordHash],
    );
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const responses = await Promise.all([email, unknownEmail].map((address) =>
      client.post('/api/auth/login').send({ email: address, password: 'wrong' }),
    ));

    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
      });
    }
  } finally {
    await fixtures.close();
  }
}, 20_000);

test('T010 compares against a dummy bcrypt hash when there is no matching account', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();
  const compareSpy = vi.mocked(compare);
  compareSpy.mockClear();

  try {
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post('/api/auth/login')
      .send({ email, password: 'wrong' });

    expect(response.status).toBe(401);
    expect(compareSpy).toHaveBeenCalledExactlyOnceWith('wrong', expect.any(String));
    expect(getRounds(compareSpy.mock.calls[0][1])).toBe(10);
  } finally {
    await fixtures.close();
  }
}, 20_000);

test.each([
  { scenario: 'missing email', field: 'email', value: undefined },
  { scenario: 'missing password', field: 'password', value: undefined },
  { scenario: 'non-string email', field: 'email', value: 123 },
  { scenario: 'non-string password', field: 'password', value: { secret: 'synthetic-value' } },
  { scenario: 'blank email', field: 'email', value: '  ' },
  { scenario: 'empty password', field: 'password', value: '' },
  { scenario: 'malformed email', field: 'email', value: 'invalid-email' },
  {
    scenario: 'overlong email', field: 'email',
    value: `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.test`,
  },
  { scenario: '73-byte password', field: 'password', value: `${'😀'.repeat(18)}a` },
])('T011 rejects $scenario before querying the database or comparing passwords', async ({ field, value }) => {
  const pool = new Pool();
  const query = vi.spyOn(pool, 'query').mockResolvedValue({ command: 'SELECT', rowCount: 0, oid: 0, fields: [], rows: [] });
  const compareSpy = vi.mocked(compare);
  compareSpy.mockClear();

  try {
    const response = await request(createApp(pool)).post('/api/auth/login').send({
      email: 'customer@example.test', password: 'Synthetic sign-in password', [field]: value,
    });

    expect.soft(response.status).toBe(400);
    expect.soft(query).not.toHaveBeenCalled();
    expect.soft(compareSpy).not.toHaveBeenCalled();
    expect(response.body).toEqual({
      error: { code: 'VALIDATION_ERROR', message: 'Check your sign-in details.', fields: { [field]: expect.any(String) } },
    });
    expect(response.text).not.toContain('synthetic-value');
  } finally {
    await pool.end();
  }
});
