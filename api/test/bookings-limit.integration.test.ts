import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { bookingFixtures, createAccount, createEvent } from './support/booking-fixtures.ts';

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
