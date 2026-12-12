import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { createEventFixtures } from './support/event-fixtures.ts';

function deleteFixtures() {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  return createEventFixtures(TEST_DATABASE_URL);
}

async function signIn(fixtures: ReturnType<typeof deleteFixtures>, role: 'admin' | 'customer') {
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
    ['Event deletion test account', fixtures.uniqueEmail(), 'fixture-not-used-for-password-authentication', role],
  );
  return `Bearer ${jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject: id, expiresIn: 3600 })}`;
}

async function seedEvent(fixtures: ReturnType<typeof deleteFixtures>) {
  const code = fixtures.uniqueEventCode();
  const { rows: [event] } = await fixtures.pool.query<{ id: string; event_code: string }>(
    `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
     VALUES ($1, $1, 'Test venue', 'Test category', '2062-06-20T13:00:00Z', 10000, 5)
     RETURNING *`, [code],
  );
  return event;
}

test('Story 4 T011 deletes an owned event and removes it from list and search', async () => {
  const fixtures = deleteFixtures();
  try {
    const admin = await signIn(fixtures, 'admin');
    const target = await seedEvent(fixtures);
    const control = await seedEvent(fixtures);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const list = () => client.get('/api/events').set('Authorization', admin);
    const search = () => client.get('/api/events/search').set('Authorization', admin).query({ name: target.event_code });

    const before = await list();
    expect(before.status).toBe(200);
    expect(before.body.events).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: target.id }), expect.objectContaining({ id: control.id }),
    ]));
    const searchBefore = await search();
    expect(searchBefore.status).toBe(200);
    expect(searchBefore.body.events).toEqual([expect.objectContaining({ id: target.id })]);

    const deleted = await client.delete(`/api/events/${target.id}`).set('Authorization', admin);
    expect(deleted.status).toBe(204);
    expect(deleted.text).toBe('');
    const { rows } = await fixtures.pool.query('SELECT * FROM events WHERE id = ANY($1::uuid[])', [[target.id, control.id]]);
    expect(rows).toEqual([control]);

    const after = await list();
    expect(after.status).toBe(200);
    expect(after.body.events).not.toContainEqual(expect.objectContaining({ id: target.id }));
    expect(after.body.events).toContainEqual(expect.objectContaining({ id: control.id }));
    const searchAfter = await search();
    expect(searchAfter.status).toBe(200);
    expect(searchAfter.body).toEqual({ events: [] });
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 4 T011 rejects malformed, missing and unauthorized deletes and preserves the existing event', async () => {
  const fixtures = deleteFixtures();
  try {
    const admin = await signIn(fixtures, 'admin');
    const customer = await signIn(fixtures, 'customer');
    const target = await seedEvent(fixtures);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const cases = [
      { id: 'not-an-id', auth: admin, status: 400, code: 'VALIDATION_ERROR' },
      { id: randomUUID(), auth: admin, status: 404, code: 'EVENT_NOT_FOUND' },
      { id: target.id, auth: null, status: 401, code: 'UNAUTHENTICATED' },
      { id: target.id, auth: 'Bearer not-a-jwt', status: 401, code: 'UNAUTHENTICATED' },
      { id: target.id, auth: customer, status: 403, code: 'FORBIDDEN' },
    ];
    for (const { id, auth, status, code } of cases) {
      const call = client.delete(`/api/events/${id}`);
      if (auth) call.set('Authorization', auth);
      const response = await call;
      expect.soft(response.status, code).toBe(status);
      expect.soft(response.body.error, code).toMatchObject({ code, message: expect.stringMatching(/\S/) });
    }
    const { rows } = await fixtures.pool.query('SELECT * FROM events WHERE id = $1', [target.id]);
    expect(rows).toEqual([target]);
  } finally {
    await fixtures.close();
  }
}, 60_000);
