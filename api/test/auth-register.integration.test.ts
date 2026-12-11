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

const invalidRegistrationCases = [
  { field: 'name', label: 'missing name', value: undefined },
  { field: 'name', label: 'non-string name', value: 123 },
  { field: 'name', label: 'blank name', value: '  ' },
  { field: 'name', label: 'overlong name', value: 'a'.repeat(101) },
  { field: 'email', label: 'missing email', value: undefined },
  { field: 'email', label: 'non-string email', value: 123 },
  { field: 'email', label: 'malformed email', value: 'invalid-email' },
  { field: 'email', label: 'overlong email', value: `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.test` },
  { field: 'password', label: 'missing password', value: undefined },
  { field: 'password', label: 'non-string password', value: { secret: 'synthetic-value' } },
  { field: 'password', label: '14-code-point password', value: '😀'.repeat(14) },
  { field: 'password', label: '73-byte password', value: `${'😀'.repeat(18)}a` },
];

test.each(invalidRegistrationCases)('T003 rejects $label without creating an account', async ({ field, value }) => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();
  const name = `Registration ${email}`;

  try {
    const response = await request(createApp(fixtures.pool)).post('/api/auth/register').send({
      name,
      email,
      password: 'Synthetic registration password',
      [field]: value,
    });
    const saved = await fixtures.pool.query('SELECT 1 FROM users WHERE email = $1 OR name = $2', [email, name]);
    expect(saved.rows).toEqual([]);
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      error: { code: 'VALIDATION_ERROR', fields: { [field]: expect.any(String) } },
    });
    expect(response.text).not.toContain('synthetic-value');
  } finally {
    try {
      await fixtures.pool.query('DELETE FROM users WHERE name = $1', [name]);
    } finally {
      await fixtures.close();
    }
  }
}, 20_000);

test.each([
  { label: '15 code points', password: '😀'.repeat(15) },
  { label: '72 UTF-8 bytes', password: '😀'.repeat(18) },
])('T003 accepts the inclusive password boundary of $label', async ({ password }) => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);

  try {
    const response = await request(createApp(fixtures.pool)).post('/api/auth/register').send({
      name: 'Boundary Customer',
      email: fixtures.uniqueEmail(),
      password,
    });
    expect(response.status).toBe(201);
  } finally {
    await fixtures.close();
  }
}, 20_000);

test('T004 rejects a duplicate normalized email and preserves the original account', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();
  const client = request(createApp(fixtures.pool));

  try {
    const original = await client.post('/api/auth/register').send({
      name: 'Original Customer', email, password: 'Original synthetic password',
    });
    expect(original.status).toBe(201);
    const { rows: before } = await fixtures.pool.query('SELECT * FROM users WHERE email = $1', [email]);
    expect(before).toHaveLength(1);

    const duplicate = await client.post('/api/auth/register').send({
      name: 'Different Customer', email: `  ${email.toUpperCase()}  `, password: 'Different synthetic password',
    });
    const { rows: after } = await fixtures.pool.query('SELECT * FROM users WHERE email = $1', [email]);
    expect(after).toEqual(before);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toMatchObject({ error: { code: 'EMAIL_EXISTS' } });
  } finally {
    await fixtures.close();
  }
}, 20_000);

test('T004 saves exactly one account for concurrent equivalent registrations', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();
  const client = request(createApp(fixtures.pool));

  try {
    const responses = await Promise.all([
      client.post('/api/auth/register').send({
        name: 'First Customer', email, password: 'First synthetic password',
      }),
      client.post('/api/auth/register').send({
        name: 'Second Customer', email: `  ${email.toUpperCase()}  `, password: 'Second synthetic password',
      }),
    ]);
    const { rows } = await fixtures.pool.query('SELECT id, name, email, role FROM users WHERE email = $1', [email]);
    expect(rows).toHaveLength(1);
    responses.sort((first, second) => first.status - second.status);
    const [created, duplicate] = responses;
    expect([created.status, duplicate.status]).toEqual([201, 409]);
    expect(created.body).toEqual({ user: rows[0] });
    expect(duplicate.body).toMatchObject({ error: { code: 'EMAIL_EXISTS' } });
  } finally {
    await fixtures.close();
  }
}, 20_000);

test.each(['admin', 'customer'])('T005 rejects a client-supplied %s role', async (role) => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  const email = fixtures.uniqueEmail();

  try {
    const response = await request(createApp(fixtures.pool)).post('/api/auth/register').send({
      name: 'Registration Customer',
      email,
      password: 'Synthetic registration password',
      role,
    });
    const { rows } = await fixtures.pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
    expect.soft(response.status).toBe(400);
    expect.soft(rows).toEqual([]);
    expect(response.body).toMatchObject({
      error: { code: 'VALIDATION_ERROR', fields: { role: expect.any(String) } },
    });
  } finally {
    await fixtures.close();
  }
}, 20_000);
