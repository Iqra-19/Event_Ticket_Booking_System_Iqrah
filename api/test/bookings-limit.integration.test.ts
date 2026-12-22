import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { bookingFixtures, createAccount, createEvent, waitForBlockedTransaction } from './support/booking-fixtures.ts';

test('T001 accepts exactly five tickets and deducts only five seats', async () => {
  const fixtures = bookingFixtures();
  try {
    const eventId = await createEvent(fixtures, 20, 50000);
    const { id, token } = await createAccount(fixtures);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 5 });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      booking: { userId: id, eventId, tickets: 5, totalPrice: '2500.00', status: 'confirmed' },
      availableSeats: 15,
    });
    const { rows } = await fixtures.pool.query(
      `SELECT e.available_seats, b.tickets, b.total_price_paise::text
       FROM events e JOIN bookings b ON b.event_id = e.id WHERE e.id = $1`,
      [eventId],
    );
    expect(rows).toEqual([{ available_seats: 15, tickets: 5, total_price_paise: '250000' }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('T001 rejects six tickets without changing seats or creating a booking', async () => {
  const fixtures = bookingFixtures();
  try {
    const eventId = await createEvent(fixtures, 20);
    const { token } = await createAccount(fixtures);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 6 });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: { code: 'BOOKING_LIMIT_EXCEEDED', message: 'You can book a maximum of 5 tickets per event.' },
    });
    const { rows } = await fixtures.pool.query(
      `SELECT available_seats, (SELECT COUNT(*)::int FROM bookings WHERE event_id = events.id) AS bookings
       FROM events WHERE id = $1`,
      [eventId],
    );
    expect(rows).toEqual([{ available_seats: 20, bookings: 0 }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test.each([
  { scenario: 'AC-03 accepts 3 + 2', prior: [3], requested: 2, expectedStatus: 201 },
  { scenario: 'AC-04 rejects 3 + 3', prior: [3], requested: 3, expectedStatus: 409 },
  { scenario: 'rejects 4 + 2', prior: [4], requested: 2, expectedStatus: 409 },
  { scenario: 'rejects 1 + 5', prior: [1], requested: 5, expectedStatus: 409 },
  { scenario: 'AC-05 rejects 5 + 1', prior: [5], requested: 1, expectedStatus: 409 },
  { scenario: 'AC-06 rejects 2 + 2 + 2', prior: [2, 2], requested: 2, expectedStatus: 409 },
])('T002 $scenario', async ({ prior, requested, expectedStatus }) => {
  const fixtures = bookingFixtures();
  try {
    const eventId = await createEvent(fixtures, 20);
    const { id, token } = await createAccount(fixtures);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const book = (tickets: number) => client.post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets });
    const readState = async () => {
      const { rows } = await fixtures.pool.query(
        `SELECT e.available_seats, b.* FROM events e
         LEFT JOIN bookings b ON b.event_id = e.id WHERE e.id = $1 ORDER BY b.id`,
        [eventId],
      );
      return rows;
    };
    for (const tickets of prior) {
      expect((await book(tickets)).status).toBe(201);
    }
    const before = await readState();

    const response = await book(requested);

    expect(response.status).toBe(expectedStatus);
    const after = await readState();
    if (expectedStatus === 409) {
      expect(response.body).toEqual({
        error: { code: 'BOOKING_LIMIT_EXCEEDED', message: 'You can book a maximum of 5 tickets per event.' },
      });
      expect(after).toEqual(before);
    } else {
      expect(response.body).toMatchObject({
        booking: { userId: id, eventId, tickets: requested, status: 'confirmed' }, availableSeats: 15,
      });
      expect(after.map(row => row.tickets).sort()).toEqual([2, 3]);
      for (const row of after) {
        expect(row).toMatchObject({ available_seats: 15, user_id: id, status: 'confirmed' });
      }
    }
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('T003 keeps allowances independent across events and accounts', async () => {
  const fixtures = bookingFixtures();
  try {
    const first = await createAccount(fixtures);
    const second = await createAccount(fixtures);
    const x = await createEvent(fixtures, 20);
    const y = await createEvent(fixtures, 20);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    for (const [account, eventId, availableSeats] of [[first, x, 15], [first, y, 15], [second, x, 10]] as const) {
      const response = await client.post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${account.token}`).send({ tickets: 5 });
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ booking: { userId: account.id, eventId, tickets: 5 }, availableSeats });
    }
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('T003 applies the same cumulative cap to an admin booking tickets', async () => {
  const fixtures = bookingFixtures();
  try {
    const { token } = await createAccount(fixtures, 'admin');
    const eventId = await createEvent(fixtures, 20);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const book = (tickets: number) => client.post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets });
    expect((await book(5)).status).toBe(201);
    const response = await book(1);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('BOOKING_LIMIT_EXCEEDED');
  } finally {
    await fixtures.close();
  }
}, 60_000);

test.each([
  { scenario: 'restores the cancelled allowance', retained: 2, requested: 3 },
  { scenario: 'preserves legacy bookings above five until cancellation', retained: 4, requested: 1 },
])('T004 $scenario', async ({ retained, requested }) => {
  const fixtures = bookingFixtures();
  try {
    const { id, token } = await createAccount(fixtures);
    const eventId = await createEvent(fixtures, 20 - retained - 3);
    // Seed both holdings directly so the legacy seven-ticket state is reachable.
    const { rows } = await fixtures.pool.query<{ id: string; tickets: number }>(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price_paise, total_price_paise)
       VALUES ($1, $2, $3, 50000, $4), ($1, $2, 3, 50000, 150000) RETURNING id, tickets`,
      [id, eventId, retained, retained * 50000],
    );
    const cancellable = rows.find(row => row.tickets === 3)!;
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const book = () => client.post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets: requested });
    const rejected = await book();
    expect(rejected.status).toBe(409);
    expect(rejected.body.error.code).toBe('BOOKING_LIMIT_EXCEEDED');

    await client.post(`/api/bookings/${cancellable.id}/cancel`)
      .set('Authorization', `Bearer ${token}`).expect(200);
    const accepted = await book();
    expect(accepted.status).toBe(201);
    expect(accepted.body).toMatchObject({ availableSeats: 15, booking: { tickets: requested } });
    const history = await fixtures.pool.query('SELECT id, tickets, status FROM bookings WHERE event_id = $1', [eventId]);
    expect(history.rows).toHaveLength(3);
    expect(history.rows).toEqual(expect.arrayContaining([
      { ...cancellable, status: 'cancelled' },
      { ...rows.find(row => row.tickets === retained), status: 'confirmed' },
      { id: accepted.body.booking.id, tickets: requested, status: 'confirmed' },
    ]));
  } finally {
    await fixtures.close();
  }
}, 60_000);

test.each([
  { quantities: [3, 3], statuses: [201, 409], confirmed: [3], seats: 17 },
  { quantities: [2, 3], statuses: [201, 201], confirmed: [2, 3], seats: 15 },
])('T005 serializes concurrent purchases of $quantities for one account', async ({ quantities, statuses, confirmed, seats }) => {
  const fixtures = bookingFixtures();
  try {
    const eventId = await createEvent(fixtures, 20);
    const { id, token } = await createAccount(fixtures);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const locker = await fixtures.pool.connect();
    let competing;
    try {
      await locker.query('BEGIN');
      await locker.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);
      const { rows: [{ pid }] } = await locker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      competing = Promise.all(quantities.map(tickets =>
        client.post(`/api/events/${eventId}/book`).set('Authorization', `Bearer ${token}`).send({ tickets }),
      ));
      // The first buyer waits on our row lock and the second waits behind the first.
      const firstBuyer = await waitForBlockedTransaction(fixtures.pool, pid);
      await waitForBlockedTransaction(fixtures.pool, firstBuyer);
    } finally {
      try {
        await locker.query('ROLLBACK');
      } finally {
        locker.release();
        await competing;
      }
    }
    const responses = await competing;
    expect(responses.map(response => response.status).sort()).toEqual(statuses);
    for (const response of responses) {
      if (response.status === 409) {
        expect(response.body.error.code).toBe('BOOKING_LIMIT_EXCEEDED');
      }
    }
    const { rows } = await fixtures.pool.query(
      `SELECT e.available_seats, b.user_id, b.tickets, b.status FROM events e
       JOIN bookings b ON b.event_id = e.id WHERE e.id = $1 ORDER BY b.tickets`,
      [eventId],
    );
    expect(rows).toEqual(confirmed.map(tickets => ({
      available_seats: seats, user_id: id, tickets, status: 'confirmed',
    })));
  } finally {
    await fixtures.close();
  }
}, 60_000);
