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
