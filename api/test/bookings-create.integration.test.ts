import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { bookingFixtures, createAccount, createBookingFixtures, createEvent } from './support/booking-fixtures.ts';

test.each([
  { previous: [3], requested: 3, scenario: 'three held' },
  { previous: [1, 2], requested: 3, scenario: 'two prior bookings' },
  { previous: [5], requested: 1, scenario: 'five held' },
])('TL-T003 rejects excess with $scenario', async ({ previous, requested }) => {
  const fixtures = bookingFixtures();
  try {
    const { token } = await createAccount(fixtures);
    const eventId = await createEvent(fixtures, 10);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const book = (tickets: number) => client.post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets });
    for (const tickets of previous) await book(tickets).expect(201);
    const response = await book(requested).expect(409);
    expect(response.body.error.code).toBe('TICKET_LIMIT_EXCEEDED');
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('TL-T003 counts five cancelled tickets toward the allowance', async () => {
  const fixtures = bookingFixtures();
  try {
    const { token } = await createAccount(fixtures);
    const eventId = await createEvent(fixtures, 10);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const post = (path: string) => client.post(path).set('Authorization', `Bearer ${token}`);
    const path = `/api/events/${eventId}/book`;
    const purchase = await post(path).send({ tickets: 5 }).expect(201);
    await post(`/api/bookings/${purchase.body.booking.id}/cancel`).expect(200);
    const response = await post(path).send({ tickets: 1 }).expect(409);
    expect(response.body.error.code).toBe('TICKET_LIMIT_EXCEEDED');
  } finally {
    await fixtures.close();
  }
}, 60_000);

test.each([5, 1])('TL-T002 accepts a first purchase of %i', async (tickets) => {
  const fixtures = bookingFixtures();
  try {
    const { id: userId, token } = await createAccount(fixtures);
    const eventId = await createEvent(fixtures, 10);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      booking: { userId, eventId, tickets, status: 'confirmed' },
      availableSeats: 10 - tickets,
    });
    const { rows } = await fixtures.pool.query(
      `SELECT bookings.tickets, events.available_seats
       FROM bookings JOIN events ON bookings.event_id = events.id
       WHERE bookings.user_id = $1 AND events.id = $2`,
      [userId, eventId],
    );
    expect(rows).toEqual([{ tickets, available_seats: 10 - tickets }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('TL-T001 rejects six tickets with ten seats available', async () => {
  const fixtures = bookingFixtures();
  try {
    const { token } = await createAccount(fixtures);
    const eventId = await createEvent(fixtures, 10);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 6 });
    expect(response.status).toBe(409);
    expect(response.body.error).toEqual({
      code: 'TICKET_LIMIT_EXCEEDED',
      message: 'You can book up to 5 tickets per event, including previous bookings.',
    });
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T002 BOOK-01 confirms two tickets and persists three remaining seats', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createBookingFixtures(TEST_DATABASE_URL);
  try {
    const { rows: [{ id: userId }] } = await fixtures.pool.query<{ id: string }>(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
      ['Booking test customer', fixtures.uniqueEmail(), 'fixture-not-used-for-password-authentication', 'customer'],
    );
    const { rows: [{ id: eventId }] } = await fixtures.pool.query<{ id: string }>(
      `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [fixtures.uniqueEventCode(), 'Booking test event', 'Hall', 'Music', new Date(Date.now() + 3_600_000), 50000, 5],
    );
    const token = jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject: userId, expiresIn: 3600 });
    const requestedAt = Date.now();
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
    const { id, bookedAt } = response.body.booking;
    expect(id).toMatch(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
    const timestamp = new Date(bookedAt);
    expect(timestamp.toISOString()).toBe(bookedAt);
    expect(timestamp.getTime()).toBeGreaterThanOrEqual(requestedAt);
    expect(timestamp.getTime()).toBeLessThanOrEqual(Date.now());
    expect(response.body).toEqual({
      booking: { id, userId, eventId, tickets: 2, unitPrice: '500.00', totalPrice: '1000.00', bookedAt, status: 'confirmed' },
      availableSeats: 3,
    });

    const saved = await fixtures.pool.query('SELECT * FROM bookings WHERE event_id = $1', [eventId]);
    expect(saved.rows).toEqual([{
      id, user_id: userId, event_id: eventId, tickets: 2, unit_price_paise: 50000,
      total_price_paise: '100000', booked_at: timestamp, status: 'confirmed',
    }]);
    const inventory = await fixtures.pool.query('SELECT available_seats FROM events WHERE id = $1', [eventId]);
    expect(inventory.rows).toEqual([{ available_seats: 3 }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);
