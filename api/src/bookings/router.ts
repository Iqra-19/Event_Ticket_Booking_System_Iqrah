import { Router, type RequestHandler } from 'express';
import type { Pool } from 'pg';
import { serializeBooking, type BookingRow } from './book.ts';

type BookingHistoryRow = BookingRow & { event_name: string; venue: string; starts_at: Date };

export function createBookingsRouter(getDatabase: () => Pool, requireAuth: RequestHandler) {
  const router = Router();
  router.use(requireAuth);

  router.get('/me', async (_request, response) => {
    try {
      const { rows } = await getDatabase().query<BookingHistoryRow>(
        `SELECT b.id, b.user_id, b.event_id, b.tickets, b.unit_price_paise, b.total_price_paise::text,
                b.booked_at, b.status, e.name AS event_name, e.venue, e.starts_at
         FROM bookings b JOIN events e ON e.id = b.event_id
         WHERE b.user_id = $1 ORDER BY b.booked_at DESC, b.id ASC`,
        [response.locals.user.id],
      );
      response.status(200).json({ bookings: rows.map((booking) => ({
        ...serializeBooking(booking),
        eventName: booking.event_name,
        venue: booking.venue,
        startsAt: booking.starts_at.toISOString(),
      })) });
    } catch {
      response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Unable to load bookings.' } });
    }
  });

  return router;
}
