// Booking domain logic: the booking row shape, money formatting and the transactional ticket purchase.
// Money is stored as integer paise (1/100 rupee) and never as a floating point number.

import type { Pool } from 'pg';

const MAX_TICKETS_PER_USER_PER_EVENT = 5;

/** A business-rule failure that maps directly to an HTTP status and a stable error code. */
export class BookingError extends Error {
  constructor(readonly status: 403 | 404 | 409, readonly code: string, message: string) {
    super(message);
  }
}

type BookableEvent = {
  starts_at: Date;
  ticket_price_paise: number;
  available_seats: number;
};

export type BookingRow = {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price_paise: number;
  total_price_paise: string;
  booked_at: Date;
  status: 'confirmed' | 'cancelled';
};

// Converts integer paise to a decimal rupee string such as "1250.50" without floating point rounding.
function formatPaise(paise: bigint): string {
  return `${paise / 100n}.${String(paise % 100n).padStart(2, '0')}`;
}

/** Converts a database row into the public JSON shape. Amounts arrive as text because totals can exceed 32 bits. */
export function serializeBooking(booking: BookingRow) {
  return {
    id: booking.id,
    userId: booking.user_id,
    eventId: booking.event_id,
    tickets: booking.tickets,
    unitPrice: formatPaise(BigInt(booking.unit_price_paise)),
    totalPrice: formatPaise(BigInt(booking.total_price_paise)),
    bookedAt: booking.booked_at.toISOString(),
    status: booking.status,
  };
}

/**
 * Books tickets in one transaction. The event row is locked with FOR UPDATE first, so concurrent bookings for
 * the same event run one after another. The start-time and seat checks therefore see the true current state
 * and seats can never be oversold. The booking stores the unit price at purchase time, so later price edits
 * do not change what the customer paid.
 */
export async function bookTickets(database: Pool, eventId: string, userId: string, tickets: number, now: () => Date) {
  const client = await database.connect();
  let discardClient = false;
  try {
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    const { rows: [event] } = await client.query<BookableEvent>(
      'SELECT starts_at, ticket_price_paise, available_seats FROM events WHERE id = $1 FOR UPDATE',
      [eventId],
    );
    if (!event) {
      throw new BookingError(404, 'EVENT_NOT_FOUND', 'The event was not found.');
    }
    // The clock is injected so tests can pin the exact moment an event starts.
    const bookedAt = now();
    if (event.starts_at <= bookedAt) {
      throw new BookingError(409, 'EVENT_STARTED', 'The event has already started.');
    }
    // A separate statement after locking sees purchases committed while this request waited.
    // Cancelled purchases still count toward the lifetime allowance for this event.
    let booked = 0n;
    if (tickets <= MAX_TICKETS_PER_USER_PER_EVENT) {
      const { rows: [total] } = await client.query<{ booked: string }>(
        'SELECT COALESCE(SUM(tickets), 0) AS booked FROM bookings WHERE user_id = $1 AND event_id = $2',
        [userId, eventId],
      );
      booked = BigInt(total.booked);
    }
    if (booked + BigInt(tickets) > MAX_TICKETS_PER_USER_PER_EVENT) {
      throw new BookingError(
        409,
        'TICKET_LIMIT_EXCEEDED',
        `You can book up to ${MAX_TICKETS_PER_USER_PER_EVENT} tickets per event, including previous bookings.`,
      );
    }
    if (event.available_seats < tickets) {
      throw new BookingError(409, 'INSUFFICIENT_SEATS', 'The event does not have enough available seats.');
    }

    const availableSeats = event.available_seats - tickets;
    // BigInt keeps price x tickets exact even when the product exceeds the safe integer range.
    const totalPrice = BigInt(event.ticket_price_paise) * BigInt(tickets);
    await client.query('UPDATE events SET available_seats = $2 WHERE id = $1', [eventId, availableSeats]);
    const { rows: [booking] } = await client.query<BookingRow>(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price_paise, total_price_paise, booked_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, user_id, event_id, tickets, unit_price_paise,
                 total_price_paise::text, booked_at, status`,
      [userId, eventId, tickets, event.ticket_price_paise, totalPrice.toString(), bookedAt],
    );
    const result = { booking: serializeBooking(booking), availableSeats };
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      discardClient = true;
    }
    throw error;
  } finally {
    client.release(discardClient);
  }
}
