// Cancels a booking and returns its tickets to the event's available seats in one transaction.

import type { Pool } from 'pg';
import { withTransaction } from '../database/transaction.ts';
import { BookingError, serializeBooking, type BookingRow } from './book.ts';

/**
 * Only the booking owner may cancel, only before the event starts, and only once. The event row is locked before
 * the booking row, the same order used by booking, seat additions and deletion, so these operations cannot
 * deadlock. Status is read again under the lock, which makes the seat refund happen exactly once even when two
 * cancel requests race.
 */
export function cancelBooking(pool: Pool, bookingId: string, userId: string, now: () => Date) {
  return withTransaction(pool, async (client) => {
    // An unlocked first read answers "not found" and "not yours" without taking locks for strangers' requests.
    const { rows: [reference] } = await client.query<Pick<BookingRow, 'event_id' | 'user_id'>>(
      'SELECT event_id, user_id FROM bookings WHERE id = $1',
      [bookingId],
    );
    if (!reference) throw new BookingError(404, 'BOOKING_NOT_FOUND', 'The booking was not found.');
    if (reference.user_id !== userId) {
      throw new BookingError(403, 'FORBIDDEN', 'Only the booking owner can cancel this booking.');
    }

    const { rows: [event] } = await client.query<{ starts_at: Date }>(
      'SELECT starts_at FROM events WHERE id = $1 FOR UPDATE', [reference.event_id],
    );
    const { rows: [current] } = await client.query<Pick<BookingRow, 'tickets' | 'status'>>(
      'SELECT tickets, status FROM bookings WHERE id = $1 FOR UPDATE', [bookingId],
    );
    if (!event || !current) throw new Error('Booking cannot be cancelled.');
    if (current.status === 'cancelled') {
      throw new BookingError(409, 'BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled.');
    }
    if (event.starts_at <= now()) {
      throw new BookingError(409, 'EVENT_STARTED', 'The event has already started.');
    }

    const { rows: [booking] } = await client.query<BookingRow>(
      `UPDATE bookings SET status = 'cancelled' WHERE id = $1
       RETURNING id, user_id, event_id, tickets, unit_price_paise,
                 total_price_paise::text, booked_at, status`,
      [bookingId],
    );
    const { rows: [{ available_seats }] } = await client.query<{ available_seats: number }>(
      `UPDATE events SET available_seats = available_seats + $2::int WHERE id = $1
       RETURNING available_seats`,
      [reference.event_id, current.tickets],
    );
    return { booking: serializeBooking(booking), availableSeats: available_seats };
  });
}
