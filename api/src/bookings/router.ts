// Routes for a signed-in user's bookings: history of their own bookings and cancellation.

import { Router, type RequestHandler } from 'express';
import type { Pool } from 'pg';
import { string, ValidationError } from 'yup';
import { BookingError, serializeBooking, type BookingRow } from './book.ts';
import { cancelBooking } from './cancel.ts';

type BookingHistoryRow = BookingRow & { event_name: string; venue: string; starts_at: Date };

const bookingIdInput = string().required().uuid('Enter a valid booking ID.').strict();

/** Every route here requires a valid token. The clock is injectable so cancellation boundaries are testable. */
export function createBookingsRouter(getDatabase: () => Pool, requireAuth: RequestHandler, now: () => Date = () => new Date()) {
  const router = Router();
  router.use(requireAuth);

  // Newest bookings first. Event name, venue and start time are joined in so the history needs no second request.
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

  // Ownership is enforced by the cancel operation, which returns 403 for someone else's booking.
  router.post('/:id/cancel', async (request, response) => {
    try {
      const bookingId = await bookingIdInput.validate(request.params.id);
      const result = await cancelBooking(getDatabase(), bookingId, response.locals.user.id, now);
      response.status(200).json(result);
    } catch (error) {
      if (error instanceof ValidationError) {
        response.status(400).json({ error: { code: 'VALIDATION_ERROR', message: error.message } });
        return;
      }
      if (error instanceof BookingError) {
        response.status(error.status).json({ error: { code: error.code, message: error.message } });
        return;
      }
      response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Unable to cancel booking.' } });
    }
  });

  return router;
}
