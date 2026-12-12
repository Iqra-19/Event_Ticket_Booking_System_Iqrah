import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { createEventFixtures } from './support/event-fixtures.ts';

const maxSeats = 2_147_483_647;

function seatFixtures() {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  return createEventFixtures(TEST_DATABASE_URL);
}

async function signIn(fixtures: ReturnType<typeof seatFixtures>, role: 'admin' | 'customer') {
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
    ['Event seats test account', fixtures.uniqueEmail(), 'fixture-not-used-for-password-authentication', role],
  );
  return `Bearer ${jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject: id, expiresIn: 3600 })}`;
}

async function seedEvent(fixtures: ReturnType<typeof seatFixtures>, availableSeats: number) {
  const { rows: [event] } = await fixtures.pool.query<{ id: string; event_code: string }>(
    `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
     VALUES ($1, 'Seats fixture', 'Test venue', 'Test category', '2062-06-20T13:00:00Z', 10000, $2)
     RETURNING *`, [fixtures.uniqueEventCode(), availableSeats],
  );
  return event;
}

async function storedSeats(fixtures: ReturnType<typeof seatFixtures>, id: string) {
  const { rows: [event] } = await fixtures.pool.query<{ available_seats: number }>(
    'SELECT available_seats FROM events WHERE id = $1', [id],
  );
  return event.available_seats;
}

test('Story 4 T012 adds 50 seats to 20 and returns the updated event', async () => {
  const fixtures = seatFixtures();
  try {
    const admin = await signIn(fixtures, 'admin');
    const { id, event_code: eventCode } = await seedEvent(fixtures, 20);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/events/${id}/add-seats`).set('Authorization', admin).send({ seats: 50 });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ event: {
      id, eventCode, name: 'Seats fixture', venue: 'Test venue', category: 'Test category',
      startsAt: '2062-06-20T13:00:00.000Z', ticketPrice: '100.00', availableSeats: 70,
    } });
    expect(await storedSeats(fixtures, id)).toBe(70);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test.each([
  { scenario: 'below the limit', initial: 20, quantities: [20, 20, 20], statuses: [200, 200, 200], totals: [40, 60, 80] },
  { scenario: 'at the limit', initial: maxSeats - 10, quantities: [10, 10], statuses: [200, 400], totals: [maxSeats] },
])('Story 4 T012 handles concurrent additions $scenario', async ({ initial, quantities, statuses, totals }) => {
  const fixtures = seatFixtures();
  try {
    const admin = await signIn(fixtures, 'admin');
    const { id } = await seedEvent(fixtures, initial);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const responses = await Promise.all(quantities.map((seats) => client.post(`/api/events/${id}/add-seats`)
      .set('Authorization', admin).send({ seats })));
    expect(responses.map(({ status }) => status).sort()).toEqual(statuses);
    const addedCounts = responses.filter(({ status }) => status === 200)
      .map(({ body }) => body.event.availableSeats as number).sort((a, b) => a - b);
    expect(addedCounts).toEqual(totals);
    for (const response of responses.filter(({ status }) => status === 400)) {
      expect(response.body.error).toMatchObject({ code: 'VALIDATION_ERROR', message: expect.stringMatching(/limit/i) });
    }
    expect(await storedSeats(fixtures, id)).toBe(totals.at(-1));
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 4 T012 rejects invalid, overflowing, missing, and unauthorized additions without writing', async () => {
  const fixtures = seatFixtures();
  try {
    const admin = await signIn(fixtures, 'admin');
    const customer = await signIn(fixtures, 'customer');
    const target = await seedEvent(fixtures, 20);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const cases = [
      { label: 'missing quantity', body: {}, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'zero quantity', body: { seats: 0 }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'negative quantity', body: { seats: -1 }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'fractional quantity', body: { seats: 1.5 }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'numeric string', body: { seats: '5' }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'quantity above storage limit', body: { seats: maxSeats + 1 }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'result above storage limit', body: { seats: maxSeats }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'malformed ID', id: 'not-an-id', status: 400, code: 'VALIDATION_ERROR' },
      { label: 'missing event', id: randomUUID(), status: 404, code: 'EVENT_NOT_FOUND' },
      { label: 'no session', auth: null, status: 401, code: 'UNAUTHENTICATED' },
      { label: 'invalid session', auth: 'Bearer not-a-jwt', status: 401, code: 'UNAUTHENTICATED' },
      { label: 'customer session', auth: customer, status: 403, code: 'FORBIDDEN' },
    ];
    for (const scenario of cases) {
      const call = client.post(`/api/events/${scenario.id ?? target.id}/add-seats`).send(scenario.body ?? { seats: 5 });
      const authorization = scenario.auth === undefined ? admin : scenario.auth;
      if (authorization) call.set('Authorization', authorization);
      const response = await call;
      expect.soft(response.status, scenario.label).toBe(scenario.status);
      expect.soft(response.body.error, scenario.label).toMatchObject({
        code: scenario.code, message: expect.stringMatching(/\S/),
      });
    }
    const { rows } = await fixtures.pool.query('SELECT * FROM events WHERE id = $1', [target.id]);
    expect(rows).toEqual([target]);
  } finally {
    await fixtures.close();
  }
}, 60_000);
