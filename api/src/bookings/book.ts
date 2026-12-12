import type { Pool } from 'pg';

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

function formatPaise(paise: bigint): string {
  return `${paise / 100n}.${String(paise % 100n).padStart(2, '0')}`;
}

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
    const bookedAt = now();
    if (event.starts_at <= bookedAt) {
      throw new BookingError(409, 'EVENT_STARTED', 'The event has already started.');
    }
    if (event.available_seats < tickets) {
      throw new BookingError(409, 'INSUFFICIENT_SEATS', 'The event does not have enough available seats.');
    }

    const availableSeats = event.available_seats - tickets;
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
