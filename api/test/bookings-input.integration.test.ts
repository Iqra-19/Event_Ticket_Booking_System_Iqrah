import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { expect, test, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { createBookingFixtures, waitForBlockedTransaction } from './support/booking-fixtures.ts';

function bookingFixtures() {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  return createBookingFixtures(TEST_DATABASE_URL);
}

async function createAccount(fixtures: ReturnType<typeof bookingFixtures>, role: 'customer' | 'admin' = 'customer') {
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
    ['Booking test account', fixtures.uniqueEmail(), 'fixture-not-used-for-password-authentication', role],
  );
  const token = jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject: id, expiresIn: 3600 });
  return { id, token };
}

async function signIn(fixtures: ReturnType<typeof bookingFixtures>) {
  return (await createAccount(fixtures)).token;
}

async function createEvent(
  fixtures: ReturnType<typeof bookingFixtures>,
  seats: number,
  priceInPaise = 50000,
  startsAt = new Date(Date.now() + 3_600_000),
) {
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [fixtures.uniqueEventCode(), 'Booking test event', 'Hall', 'Music', startsAt, priceInPaise, seats],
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

test('Story 5 T005 closes booking exactly at the event start', async () => {
  const fixtures = bookingFixtures();
  const startsAt = new Date(Date.now() + 60_000);
  try {
    const eventId = await createEvent(fixtures, 5, 50000, startsAt);
    const token = await signIn(fixtures);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const book = (tickets: number) => client.post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(startsAt.getTime() - 1);
    expect((await book(1)).status).toBe(201);

    for (const [offset, tickets] of [[0, 1], [0, 5], [1, 1]]) {
      vi.setSystemTime(startsAt.getTime() + offset);
      const response = await book(tickets);
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ error: { code: 'EVENT_STARTED' } });
    }
    const { rows } = await fixtures.pool.query(
      `SELECT available_seats, (SELECT COUNT(*)::int FROM bookings WHERE event_id = events.id) AS bookings
       FROM events WHERE id = $1`,
      [eventId],
    );
    expect(rows).toEqual([{ available_seats: 4, bookings: 1 }]);
  } finally {
    vi.useRealTimers();
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T005 checks the time again after waiting for the event lock', async () => {
  const fixtures = bookingFixtures();
  const startsAt = new Date(Date.now() + 60_000);
  try {
    const eventId = await createEvent(fixtures, 5, 50000, startsAt);
    const token = await signIn(fixtures);
    const locker = await fixtures.pool.connect();
    let response;
    try {
      await locker.query('BEGIN');
      await locker.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);
      const { rows: [{ pid }] } = await locker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(startsAt.getTime() - 1);
      response = request(createApp(fixtures.pool, fixtures.signingSecret))
        .post(`/api/events/${eventId}/book`).set('Authorization', `Bearer ${token}`)
        .send({ tickets: 1 }).then((result) => result);
      await waitForBlockedTransaction(fixtures.pool, pid);
      vi.setSystemTime(startsAt);
    } finally {
      try {
        await locker.query('ROLLBACK');
      } finally {
        locker.release();
        await response;
      }
    }
    expect((await response).status).toBe(409);
    expect((await response).body).toMatchObject({ error: { code: 'EVENT_STARTED' } });
    const { rows } = await fixtures.pool.query(
      `SELECT available_seats, EXISTS (SELECT 1 FROM bookings WHERE event_id = events.id) AS booked
       FROM events WHERE id = $1`,
      [eventId],
    );
    expect(rows).toEqual([{ available_seats: 5, booked: false }]);
  } finally {
    vi.useRealTimers();
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T006 confirms only one concurrent booking for the last seat', async () => {
  const fixtures = bookingFixtures();
  try {
    const eventId = await createEvent(fixtures, 1);
    const customers = await Promise.all([createAccount(fixtures), createAccount(fixtures)]);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const locker = await fixtures.pool.connect();
    let competing;
    try {
      await locker.query('BEGIN');
      await locker.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);
      const { rows: [{ pid }] } = await locker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      competing = Promise.all(customers.map(({ token }) =>
        client.post(`/api/events/${eventId}/book`).set('Authorization', `Bearer ${token}`).send({ tickets: 1 }),
      ));
      await waitForBlockedTransaction(fixtures.pool, pid);
    } finally {
      try {
        await locker.query('ROLLBACK');
      } finally {
        locker.release();
        await competing;
      }
    }
    const responses = await competing;
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(responses.find(({ status }) => status === 409)?.body).toMatchObject({
      error: { code: 'INSUFFICIENT_SEATS' },
    });
    const winner = customers[responses.findIndex(({ status }) => status === 201)];
    expect(responses.find(({ status }) => status === 201)?.body).toMatchObject({
      booking: { userId: winner.id, status: 'confirmed', tickets: 1 }, availableSeats: 0,
    });
    const { rows } = await fixtures.pool.query(
      `SELECT events.available_seats, bookings.user_id, bookings.tickets
       FROM events JOIN bookings ON bookings.event_id = events.id WHERE events.id = $1`,
      [eventId],
    );
    expect(rows).toEqual([{ available_seats: 0, user_id: winner.id, tickets: 1 }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T006 rolls back the decrement when the booking insert fails', async () => {
  const fixtures = bookingFixtures();
  try {
    const eventId = await createEvent(fixtures, 5);
    const { id: userId, token } = await createAccount(fixtures);
    const locker = await fixtures.pool.connect();
    let pending;
    let committed = false;
    try {
      await locker.query('BEGIN');
      await locker.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);
      const { rows: [{ pid }] } = await locker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      pending = request(createApp(fixtures.pool, fixtures.signingSecret))
        .post(`/api/events/${eventId}/book`).set('Authorization', `Bearer ${token}`)
        .send({ tickets: 2 }).then((response) => response);
      await waitForBlockedTransaction(fixtures.pool, pid);
      // The request has authenticated and is waiting on our event lock. Removing this
      // fixture account forces the later booking insert to fail its foreign-key check.
      await locker.query('DELETE FROM users WHERE id = $1', [userId]);
      await locker.query('COMMIT');
      committed = true;
    } finally {
      try {
        if (!committed) await locker.query('ROLLBACK');
      } finally {
        locker.release();
        await pending;
      }
    }
    const response = await pending;
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Unable to book tickets.' } });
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

test.each(['confirmed', 'cancelled'] as const)(
  'Story 5 T007 rejects deletion when an event has a %s booking',
  async (status) => {
    const fixtures = bookingFixtures();
    try {
      const eventId = await createEvent(fixtures, 3);
      const [customer, admin] = await Promise.all([createAccount(fixtures), createAccount(fixtures, 'admin')]);
      await fixtures.pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_paise, total_price_paise, status)
         VALUES ($1, $2, 2, 50000, 100000, $3)`,
        [customer.id, eventId, status],
      );
      const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
        .delete(`/api/events/${eventId}`).set('Authorization', `Bearer ${admin.token}`);
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ error: { code: 'EVENT_HAS_BOOKINGS' } });
      const { rows } = await fixtures.pool.query(
        `SELECT events.available_seats, bookings.status
         FROM events JOIN bookings ON bookings.event_id = events.id WHERE events.id = $1`,
        [eventId],
      );
      expect(rows).toEqual([{ available_seats: 3, status }]);
    } finally {
      await fixtures.close();
    }
  },
  60_000,
);

test.each(['booking', 'deletion'] as const)(
  'Story 5 T007 preserves a consistent event when %s wins the lock race',
  async (first) => {
    const fixtures = bookingFixtures();
    try {
      const eventId = await createEvent(fixtures, 5);
      const [customer, admin] = await Promise.all([createAccount(fixtures), createAccount(fixtures, 'admin')]);
      const client = request(createApp(fixtures.pool, fixtures.signingSecret));
      const book = () => client.post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${customer.token}`).send({ tickets: 1 }).then((response) => response);
      const remove = () => client.delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${admin.token}`).then((response) => response);
      const locker = await fixtures.pool.connect();
      let booking;
      let deletion;
      try {
        await locker.query('BEGIN');
        await locker.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);
        const { rows: [{ pid }] } = await locker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
        if (first === 'booking') booking = book();
        else deletion = remove();
        await waitForBlockedTransaction(fixtures.pool, pid);
        booking ??= book();
        deletion ??= remove();
      } finally {
        try {
          await locker.query('ROLLBACK');
        } finally {
          locker.release();
          await Promise.all([booking, deletion]);
        }
      }
      const [booked, deleted] = await Promise.all([booking, deletion]);
      const events = await fixtures.pool.query('SELECT available_seats FROM events WHERE id = $1', [eventId]);
      const bookings = await fixtures.pool.query('SELECT user_id, status FROM bookings WHERE event_id = $1', [eventId]);
      if (first === 'booking') {
        expect(booked.status).toBe(201);
        expect(deleted.status).toBe(409);
        expect(deleted.body).toMatchObject({ error: { code: 'EVENT_HAS_BOOKINGS' } });
        expect(events.rows).toEqual([{ available_seats: 4 }]);
        expect(bookings.rows).toEqual([{ user_id: customer.id, status: 'confirmed' }]);
      } else {
        expect(booked.status).toBe(404);
        expect(deleted.status).toBe(204);
        expect(booked.body).toMatchObject({ error: { code: 'EVENT_NOT_FOUND' } });
        expect(events.rows).toEqual([]);
        expect(bookings.rows).toEqual([]);
      }
    } finally {
      await fixtures.close();
    }
  },
  60_000,
);

test('Story 5 T008 counts confirmed tickets and preserves restoration capacity', async () => {
  const fixtures = bookingFixtures();
  const limit = 2_147_483_647;
  try {
    const eventId = await createEvent(fixtures, limit - 5);
    const [customer, admin] = await Promise.all([createAccount(fixtures), createAccount(fixtures, 'admin')]);
    await fixtures.pool.query(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price_paise, total_price_paise, status)
       VALUES ($1, $2, 3, 50000, 150000, 'confirmed'), ($1, $2, 4, 50000, 200000, 'cancelled')`,
      [customer.id, eventId],
    );
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const add = (seats: number) => client.post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${admin.token}`).send({ seats });
    const atLimit = await add(2);
    expect(atLimit.status).toBe(200);
    expect(atLimit.body).toMatchObject({ event: { availableSeats: limit - 3 } });
    const excess = await add(1);
    expect(excess.status).toBe(400);
    expect(excess.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    const { rows } = await fixtures.pool.query('SELECT available_seats FROM events WHERE id = $1', [eventId]);
    expect(rows).toEqual([{ available_seats: limit - 3 }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T008 counts a booking committed while a seat addition waited', async () => {
  const fixtures = bookingFixtures();
  const limit = 2_147_483_647;
  try {
    const eventId = await createEvent(fixtures, limit - 1);
    const [customer, admin] = await Promise.all([createAccount(fixtures), createAccount(fixtures, 'admin')]);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const locker = await fixtures.pool.connect();
    let booking;
    let addition;
    try {
      await locker.query('BEGIN');
      // Hold the account row to stop the booking at its foreign-key check while it holds the event lock.
      await locker.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [customer.id]);
      const { rows: [{ pid }] } = await locker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      booking = client.post(`/api/events/${eventId}/book`).set('Authorization', `Bearer ${customer.token}`)
        .send({ tickets: 1 }).then((response) => response);
      const bookingPid = await waitForBlockedTransaction(fixtures.pool, pid);
      addition = client.post(`/api/events/${eventId}/add-seats`).set('Authorization', `Bearer ${admin.token}`)
        .send({ seats: 2 }).then((response) => response);
      await waitForBlockedTransaction(fixtures.pool, bookingPid);
    } finally {
      try {
        await locker.query('ROLLBACK');
      } finally {
        locker.release();
        await Promise.all([booking, addition]);
      }
    }
    const [booked, added] = await Promise.all([booking, addition]);
    expect(booked.status).toBe(201);
    expect(added.status).toBe(400);
    expect(added.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    const { rows } = await fixtures.pool.query(
      `SELECT events.available_seats, bookings.tickets
       FROM events JOIN bookings ON bookings.event_id = events.id WHERE events.id = $1`,
      [eventId],
    );
    expect(rows).toEqual([{ available_seats: limit - 2, tickets: 1 }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);
