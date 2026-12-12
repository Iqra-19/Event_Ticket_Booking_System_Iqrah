import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { createBookingFixtures } from './support/booking-fixtures.ts';

function bookingFixtures() {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  return createBookingFixtures(TEST_DATABASE_URL);
}

async function signIn(fixtures: ReturnType<typeof bookingFixtures>) {
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
    ['Booking test customer', fixtures.uniqueEmail(), 'fixture-not-used-for-password-authentication', 'customer'],
  );
  return jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject: id, expiresIn: 3600 });
}

async function createEvent(fixtures: ReturnType<typeof bookingFixtures>, seats: number, priceInPaise = 50000) {
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [fixtures.uniqueEventCode(), 'Booking test event', 'Hall', 'Music', new Date(Date.now() + 3_600_000), priceInPaise, seats],
  );
  return id;
}

test.each([
  { scenario: 'two remaining seats', tickets: 2, priceInPaise: 50000, total: '1000.00', totalInPaise: '100000' },
  {
    scenario: 'the PostgreSQL integer maximum',
    tickets: 2_147_483_647, priceInPaise: 2_147_483_647,
    total: '46116860141324206.09', totalInPaise: '4611686014132420609',
  },
])('Story 5 T003 books $scenario with an exact total and leaves zero seats', async ({ tickets, priceInPaise, total, totalInPaise }) => {
  const fixtures = bookingFixtures();
  try {
    const eventId = await createEvent(fixtures, tickets, priceInPaise);
    const token = await signIn(fixtures);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ availableSeats: 0, booking: { tickets, totalPrice: total } });
    const { rows } = await fixtures.pool.query(
      `SELECT events.available_seats, bookings.total_price_paise
       FROM events JOIN bookings ON bookings.event_id = events.id WHERE events.id = $1`,
      [eventId],
    );
    expect(rows).toEqual([{ available_seats: 0, total_price_paise: totalInPaise }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T003 returns a tickets field error for invalid quantities', async () => {
  const fixtures = bookingFixtures();
  const cases = [
    ['omitted', {}],
    ['null', { tickets: null }],
    ['string', { tickets: '2' }],
    ['zero', { tickets: 0 }],
    ['negative', { tickets: -1 }],
    ['fractional', { tickets: 1.5 }],
    ['boolean', { tickets: true }],
    ['object', { tickets: {} }],
    ['array', { tickets: [2] }],
  ] as const;
  try {
    const eventId = await createEvent(fixtures, 5);
    const token = await signIn(fixtures);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    for (const [scenario, body] of cases) {
      const response = await client.post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${token}`).send(body);
      expect(response.status, scenario).toBe(400);
      expect(response.body, scenario).toMatchObject({
        error: { code: 'VALIDATION_ERROR', fields: { tickets: expect.stringMatching(/\S/) } },
      });
      const { rows } = await fixtures.pool.query(
        `SELECT available_seats, EXISTS (SELECT 1 FROM bookings WHERE event_id = events.id) AS booked
         FROM events WHERE id = $1`,
        [eventId],
      );
      expect(rows, scenario).toEqual([{ available_seats: 5, booked: false }]);
    }
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T003 rejects a malformed booking event ID without writing', async () => {
  const fixtures = bookingFixtures();
  try {
    const eventId = await createEvent(fixtures, 5);
    const token = await signIn(fixtures);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/events/${eventId}-invalid/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    const { rows } = await fixtures.pool.query(
      `SELECT available_seats, EXISTS (SELECT 1 FROM bookings WHERE event_id = events.id) AS booked
       FROM events WHERE id = $1`,
      [eventId],
    );
    expect(rows).toEqual([{ available_seats: 5, booked: false }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T003 reports insufficient seats without changing inventory', async () => {
  const fixtures = bookingFixtures();
  try {
    const token = await signIn(fixtures);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    for (const [availableSeats, tickets] of [[1, 2], [0, 1], [5, 2_147_483_648]]) {
      const eventId = await createEvent(fixtures, availableSeats);
      const response = await client.post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${token}`).send({ tickets });
      expect(response.status, `request ${tickets} of ${availableSeats}`).toBe(409);
      expect(response.body).toMatchObject({ error: { code: 'INSUFFICIENT_SEATS' } });
      const { rows } = await fixtures.pool.query(
        `SELECT available_seats, EXISTS (SELECT 1 FROM bookings WHERE event_id = events.id) AS booked
         FROM events WHERE id = $1`,
        [eventId],
      );
      expect(rows).toEqual([{ available_seats: availableSeats, booked: false }]);
    }
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T003 reports a well-formed event ID with no matching event', async () => {
  const fixtures = bookingFixtures();
  try {
    const eventId = randomUUID();
    const token = await signIn(fixtures);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets: 2 });
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ error: { code: 'EVENT_NOT_FOUND' } });
    const { rows } = await fixtures.pool.query('SELECT id FROM bookings WHERE event_id = $1', [eventId]);
    expect(rows).toEqual([]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T004 authenticates before validating booking input', async () => {
  const fixtures = bookingFixtures();
  try {
    const eventId = await createEvent(fixtures, 5);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    for (const token of [undefined, 'invalid-token']) {
      for (const [id, body] of [[eventId, { tickets: 2 }], ['malformed-id', { tickets: 'invalid' }]] as const) {
        const call = client.post(`/api/events/${id}/book`);
        if (token) call.set('Authorization', `Bearer ${token}`);
        const response = await call.send(body);
        expect(response.status).toBe(401);
        expect(response.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
      }
    }
    const { rows } = await fixtures.pool.query(
      `SELECT available_seats, EXISTS (SELECT 1 FROM bookings WHERE event_id = events.id) AS booked
       FROM events WHERE id = $1`,
      [eventId],
    );
    expect(rows).toEqual([{ available_seats: 5, booked: false }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);
