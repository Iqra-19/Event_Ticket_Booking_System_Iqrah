import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import express, { type RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import request from 'supertest';
import { expect, test, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import * as auth from '../src/auth.ts';
import { createAuthFixtures } from './support/auth-fixtures.ts';

async function seedCustomer(fixtures: ReturnType<typeof createAuthFixtures>) {
  const email = fixtures.uniqueEmail();
  const name = 'Protected Profile Customer';
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'customer') RETURNING id`,
    [name, email, 'fixture-not-used-for-password-authentication'],
  );
  return { id, name, email, role: 'customer' };
}

function createAdminFixture(fixtures: ReturnType<typeof createAuthFixtures>) {
  const app = express();
  const handler = vi.fn<RequestHandler>((_request, response) => { response.json({ ok: true }); });
  app.get('/test/admin', auth.createRequireAuth(() => fixtures.pool, () => fixtures.signingSecret),
    auth.requireAdmin, handler);
  return { client: request(app), handler };
}

test('T017 denies an authenticated customer access to the admin handler', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  try {
    const { id } = await seedCustomer(fixtures);
    const token = jwt.sign({}, fixtures.signingSecret, { subject: id, expiresIn: 3600 });
    const { client, handler } = createAdminFixture(fixtures);
    const response = await client.get('/test/admin').set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
    expect(handler).not.toHaveBeenCalled();
  } finally {
    await fixtures.close();
  }
}, 20_000);

test('T017 rejects missing credentials before the admin handler runs', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  try {
    const { client, handler } = createAdminFixture(fixtures);
    const response = await client.get('/test/admin');
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    expect(handler).not.toHaveBeenCalled();
  } finally {
    await fixtures.close();
  }
});

test('T018 allows a stored admin and denies the same token after demotion', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);
  try {
    const { id } = await seedCustomer(fixtures);
    await fixtures.pool.query('UPDATE users SET role = $1 WHERE id = $2', ['admin', id]);
    const token = jwt.sign({}, fixtures.signingSecret, { subject: id, expiresIn: 3600 });
    const { client, handler } = createAdminFixture(fixtures);
    const call = () => client.get('/test/admin').set('Authorization', `Bearer ${token}`);
    const allowed = await call();
    expect(allowed.status).toBe(200);
    expect(allowed.body).toEqual({ ok: true });
    expect(handler).toHaveBeenCalledOnce();

    await fixtures.pool.query('UPDATE users SET role = $1 WHERE id = $2', ['customer', id]);
    const forbidden = await call();
    expect(forbidden.status).toBe(403);
    expect(forbidden.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
    expect(handler).toHaveBeenCalledOnce();
  } finally {
    await fixtures.close();
  }
}, 20_000);

test('T012 returns the public profile and resolves the current role for the same token', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);

  try {
    const user = await seedCustomer(fixtures);
    const token = jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject: user.id, expiresIn: 3600 });
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const profile = () => client.get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    const before = await profile();
    expect(before.status).toBe(200);
    expect(before.body).toEqual({ user });

    await fixtures.pool.query('UPDATE users SET role = $1 WHERE id = $2', ['admin', user.id]);
    const after = await profile();
    expect(after.status).toBe(200);
    expect(after.body).toEqual({ user: { ...user, role: 'admin' } });
  } finally {
    await fixtures.close();
  }
}, 20_000);

test.each([
  { scenario: 'unknown account', claims: () => ({ sub: randomUUID(), exp: Math.floor(Date.now() / 1000) + 3600 }) },
  { scenario: 'missing subject', claims: () => ({ exp: Math.floor(Date.now() / 1000) + 3600 }) },
  { scenario: 'missing expiry', claims: (id: string) => ({ sub: id }) },
])('T012 rejects a signed token with $scenario', async ({ claims }) => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);

  try {
    const { id } = await seedCustomer(fixtures);
    const token = jwt.sign(claims(id), fixtures.signingSecret, { algorithm: 'HS256' });
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    expect(response.body).not.toHaveProperty('user');
  } finally {
    await fixtures.close();
  }
}, 20_000);

test('T015 rejects an expired JWT for an existing account', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);

  try {
    const { id } = await seedCustomer(fixtures);
    const token = jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject: id, expiresIn: -60 });
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' },
    });
  } finally {
    await fixtures.close();
  }
}, 20_000);

test('T016 rejects a JWT signed with a different secret', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createAuthFixtures(TEST_DATABASE_URL);

  try {
    const { id } = await seedCustomer(fixtures);
    const token = jwt.sign({}, randomUUID(), { algorithm: 'HS256', subject: id, expiresIn: 3600 });
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' },
    });
  } finally {
    await fixtures.close();
  }
}, 20_000);

test('T013 rejects a missing authorization header without looking up an account', async () => {
  const pool = new Pool();
  const query = vi.spyOn(pool, 'query').mockImplementation(() => {
    throw new Error('Unexpected account lookup');
  });

  try {
    const response = await request(createApp(pool, randomUUID())).get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' },
    });
    expect(query).not.toHaveBeenCalled();
  } finally {
    await pool.end();
  }
});

test.each([
  {
    scenario: 'a non-Bearer scheme',
    header: (secret: string) => `Basic ${jwt.sign({}, secret, {
      algorithm: 'HS256', subject: randomUUID(), expiresIn: 3600,
    })}`,
  },
  { scenario: 'an empty Bearer value', header: () => 'Bearer ' },
  { scenario: 'a malformed JWT', header: () => 'Bearer not-a-jwt' },
  {
    scenario: 'a JWT signed with a disallowed algorithm',
    header: (secret: string) => `Bearer ${jwt.sign({}, secret, {
      algorithm: 'HS384', subject: randomUUID(), expiresIn: 3600,
    })}`,
  },
])('T014 rejects $scenario without looking up an account', async ({ header }) => {
  const pool = new Pool();
  const query = vi.spyOn(pool, 'query').mockImplementation(() => {
    throw new Error('Unexpected account lookup');
  });
  const signingSecret = randomUUID();

  try {
    const response = await request(createApp(pool, signingSecret)).get('/api/auth/me')
      .set('Authorization', header(signingSecret));

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' },
    });
    expect(query).not.toHaveBeenCalled();
  } finally {
    await pool.end();
  }
});
