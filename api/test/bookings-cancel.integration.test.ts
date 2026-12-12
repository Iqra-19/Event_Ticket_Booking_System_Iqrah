import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { bookingFixtures, createAccount, createEvent } from './support/booking-fixtures.ts';

async function seedBooking(
  fixtures: ReturnType<typeof bookingFixtures>, userId: string, eventId: string,
  status: 'confirmed' | 'cancelled' = 'confirmed',
) {
  const { rows: [booking] } = await fixtures.pool.query<{ id: string; booked_at: Date }>(
    `INSERT INTO bookings (user_id, event_id, tickets, unit_price_paise, total_price_paise, status)
     VALUES ($1, $2, 2, 50000, 100000, $3) RETURNING id, booked_at`,
    [userId, eventId, status],
  );
  return booking;
}

async function expectInventory(
  fixtures: ReturnType<typeof bookingFixtures>, bookingId: string, status: 'confirmed' | 'cancelled', seats: number,
) {
  const { rows } = await fixtures.pool.query(
    `SELECT events.available_seats, bookings.status FROM bookings JOIN events ON events.id = bookings.event_id
     WHERE bookings.id = $1`,
    [bookingId],
  );
  expect(rows).toEqual([{ available_seats: seats, status }]);
}

test('Story 5 T014 cancels an owned booking, restores seats, and retains its history', async () => {
  const fixtures = bookingFixtures();
  try {
    const customer = await createAccount(fixtures);
    const eventId = await createEvent(fixtures, 3);
    const booking = await seedBooking(fixtures, customer.id, eventId);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const response = await client.post(`/api/bookings/${booking.id}/cancel`).set('Authorization', `Bearer ${customer.token}`);
    expect(response.status).toBe(200);
    const expectedBooking = {
      id: booking.id, userId: customer.id, eventId, tickets: 2, unitPrice: '500.00', totalPrice: '1000.00',
      bookedAt: booking.booked_at.toISOString(), status: 'cancelled',
    };
    expect(response.body).toEqual({ booking: expectedBooking, availableSeats: 5 });
    const { rows } = await fixtures.pool.query(
      `SELECT events.available_seats, bookings.status FROM bookings JOIN events ON events.id = bookings.event_id
       WHERE bookings.id = $1`,
      [booking.id],
    );
    expect(rows).toEqual([{ available_seats: 5, status: 'cancelled' }]);
    const history = await client.get('/api/bookings/me').set('Authorization', `Bearer ${customer.token}`);
    expect(history.status).toBe(200);
    expect(history.body.bookings).toEqual([expect.objectContaining(expectedBooking)]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T015 rejects unauthorized or malformed cancellation requests without changes', async () => {
  const fixtures = bookingFixtures();
  try {
    const customer = await createAccount(fixtures);
    const eventId = await createEvent(fixtures, 3);
    const booking = await seedBooking(fixtures, customer.id, eventId);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const path = `/api/bookings/${booking.id}/cancel`;
    const missing = await client.post(path);
    const invalid = await client.post(path).set('Authorization', 'Bearer invalid-token');
    for (const response of [missing, invalid]) {
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
      await expectInventory(fixtures, booking.id, 'confirmed', 3);
    }
    const malformed = await client.post(`/api/bookings/${booking.id}-invalid/cancel`)
      .set('Authorization', `Bearer ${customer.token}`);
    expect(malformed.status).toBe(400);
    expect(malformed.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    await expectInventory(fixtures, booking.id, 'confirmed', 3);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T015 rejects cancellation of an absent booking', async () => {
  const fixtures = bookingFixtures();
  try {
    const customer = await createAccount(fixtures);
    const eventId = await createEvent(fixtures, 3);
    const booking = await seedBooking(fixtures, customer.id, eventId);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/bookings/${randomUUID()}/cancel`).set('Authorization', `Bearer ${customer.token}`);
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ error: { code: 'BOOKING_NOT_FOUND' } });
    await expectInventory(fixtures, booking.id, 'confirmed', 3);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T015 enforces cancellation ownership for customers and admins', async () => {
  const fixtures = bookingFixtures();
  try {
    const [owner, customer, admin] = await Promise.all([
      createAccount(fixtures), createAccount(fixtures), createAccount(fixtures, 'admin'),
    ]);
    const eventId = await createEvent(fixtures, 3);
    const booking = await seedBooking(fixtures, owner.id, eventId);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    for (const actor of [customer, admin]) {
      const response = await client.post(`/api/bookings/${booking.id}/cancel`).set('Authorization', `Bearer ${actor.token}`);
      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
      await expectInventory(fixtures, booking.id, 'confirmed', 3);
    }
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T015 gives cancelled status precedence over event time', async () => {
  const fixtures = bookingFixtures();
  try {
    const customer = await createAccount(fixtures);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    for (const offset of [3_600_000, -3_600_000]) {
      const eventId = await createEvent(fixtures, 5, 50000, new Date(Date.now() + offset));
      const booking = await seedBooking(fixtures, customer.id, eventId, 'cancelled');
      const response = await client.post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${customer.token}`);
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ error: { code: 'BOOKING_ALREADY_CANCELLED' } });
      await expectInventory(fixtures, booking.id, 'cancelled', 5);
    }
  } finally {
    await fixtures.close();
  }
}, 60_000);
