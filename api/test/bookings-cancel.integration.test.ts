import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { expect, test, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { bookingFixtures, createAccount, createEvent, waitForBlockedTransaction } from './support/booking-fixtures.ts';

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

test('Story 5 T015 rejects at and after the edited event start', async () => {
  const fixtures = bookingFixtures();
  try {
    const [customer, admin] = await Promise.all([createAccount(fixtures), createAccount(fixtures, 'admin')]);
    const eventId = await createEvent(fixtures, 3);
    const booking = await seedBooking(fixtures, customer.id, eventId);
    const editedStart = new Date(Date.now() + 60_000);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const edit = await client.put(`/api/events/${eventId}`).set('Authorization', `Bearer ${admin.token}`).send({
      eventCode: fixtures.uniqueEventCode(), name: 'Edited test event', venue: 'Hall', category: 'Music',
      startsAt: editedStart.toISOString(), ticketPrice: '500.00',
    });
    expect(edit.status).toBe(200);
    vi.useFakeTimers({ toFake: ['Date'] });
    for (const offset of [0, 1]) {
      vi.setSystemTime(editedStart.getTime() + offset);
      const response = await client.post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${customer.token}`);
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ error: { code: 'EVENT_STARTED' } });
      await expectInventory(fixtures, booking.id, 'confirmed', 3);
    }
  } finally {
    vi.useRealTimers();
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T015 checks the event start after a cancellation waited for its lock', async () => {
  const fixtures = bookingFixtures();
  const startsAt = new Date(Date.now() + 60_000);
  try {
    const customer = await createAccount(fixtures);
    const eventId = await createEvent(fixtures, 3, 50000, startsAt);
    const booking = await seedBooking(fixtures, customer.id, eventId);
    const locker = await fixtures.pool.connect();
    let pending;
    try {
      await locker.query('BEGIN');
      await locker.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);
      const { rows: [{ pid }] } = await locker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(startsAt.getTime() - 1);
      pending = request(createApp(fixtures.pool, fixtures.signingSecret))
        .post(`/api/bookings/${booking.id}/cancel`).set('Authorization', `Bearer ${customer.token}`)
        .then((response) => response);
      await waitForBlockedTransaction(fixtures.pool, pid);
      vi.setSystemTime(startsAt);
    } finally {
      try {
        await locker.query('ROLLBACK');
      } finally {
        locker.release();
        await pending;
      }
    }
    const response = await pending;
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ error: { code: 'EVENT_STARTED' } });
    await expectInventory(fixtures, booking.id, 'confirmed', 3);
  } finally {
    vi.useRealTimers();
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T016 restores seats once when cancellation requests race', async () => {
  const fixtures = bookingFixtures();
  try {
    const customer = await createAccount(fixtures);
    const eventId = await createEvent(fixtures, 3);
    const booking = await seedBooking(fixtures, customer.id, eventId);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const locker = await fixtures.pool.connect();
    let pending;
    try {
      await locker.query('BEGIN');
      await locker.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);
      const { rows: [{ pid }] } = await locker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      const cancel = () => client.post(`/api/bookings/${booking.id}/cancel`).set('Authorization', `Bearer ${customer.token}`);
      pending = Promise.all([cancel(), cancel()]);
      await waitForBlockedTransaction(fixtures.pool, pid);
    } finally {
      try {
        await locker.query('ROLLBACK');
      } finally {
        locker.release();
        await pending;
      }
    }
    const responses = await pending;
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(responses.find(({ status }) => status === 200)?.body).toMatchObject({ availableSeats: 5 });
    expect(responses.find(({ status }) => status === 409)?.body).toMatchObject({
      error: { code: 'BOOKING_ALREADY_CANCELLED' },
    });
    await expectInventory(fixtures, booking.id, 'cancelled', 5);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T016 rolls back cancellation when seat restoration fails', async () => {
  const fixtures = bookingFixtures();
  const seatLimit = 2_147_483_647;
  try {
    const customer = await createAccount(fixtures);
    // Only this event bypasses the add-seats guard. Restoring the two seats must overflow PostgreSQL integer.
    const eventId = await createEvent(fixtures, seatLimit);
    const booking = await seedBooking(fixtures, customer.id, eventId);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/bookings/${booking.id}/cancel`).set('Authorization', `Bearer ${customer.token}`);
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Unable to cancel booking.' } });
    await expectInventory(fixtures, booking.id, 'confirmed', seatLimit);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test.each(['addition', 'cancellation'] as const)(
  'Story 5 T016 stays within capacity when the %s obtains the event lock first',
  async (first) => {
    const fixtures = bookingFixtures();
    const seatLimit = 2_147_483_647;
    try {
      const [customer, admin] = await Promise.all([createAccount(fixtures), createAccount(fixtures, 'admin')]);
      const eventId = await createEvent(fixtures, seatLimit - 3);
      const booking = await seedBooking(fixtures, customer.id, eventId);
      const client = request(createApp(fixtures.pool, fixtures.signingSecret));
      const addSeats = () => client.post(`/api/events/${eventId}/add-seats`).set('Authorization', `Bearer ${admin.token}`)
        .send({ seats: 2 }).then((response) => response);
      const cancel = () => client.post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${customer.token}`).then((response) => response);
      const locker = await fixtures.pool.connect();
      let addition;
      let cancellation;
      try {
        await locker.query('BEGIN');
        await locker.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);
        const { rows: [{ pid }] } = await locker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
        if (first === 'addition') addition = addSeats();
        else cancellation = cancel();
        await waitForBlockedTransaction(fixtures.pool, pid);
        addition ??= addSeats();
        cancellation ??= cancel();
      } finally {
        try {
          await locker.query('ROLLBACK');
        } finally {
          locker.release();
          await Promise.all([addition, cancellation]);
        }
      }
      const [added, cancelled] = await Promise.all([addition, cancellation]);
      expect(added.status).toBe(400);
      expect(added.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
      expect(cancelled.status).toBe(200);
      expect(cancelled.body).toMatchObject({ availableSeats: seatLimit - 1 });
      await expectInventory(fixtures, booking.id, 'cancelled', seatLimit - 1);
    } finally {
      await fixtures.close();
    }
  },
  60_000,
);
