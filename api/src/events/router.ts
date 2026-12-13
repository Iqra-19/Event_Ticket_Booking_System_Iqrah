// Event routes: browse and search upcoming events, book tickets, and (for admins) create, edit, delete and add seats.
// Every route requires a signed-in user. Admin-only routes also pass through requireAdmin.

import { Router, type RequestHandler, type Response } from 'express';
import { DatabaseError, type Pool } from 'pg';
import { number, object, string, ValidationError } from 'yup';
import { BookingError, bookTickets } from '../bookings/book.ts';
import { withTransaction } from '../database/transaction.ts';

const maxInteger = 2_147_483_647;
// Timestamps must carry an explicit UTC offset (Z or +05:30), so the server's own time zone never changes the meaning.
const offsetTimestamp = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

// Converts a validated rupee string such as "125.5" to integer paise (12550) using string math, never floats.
function priceInPaise(price: string): number {
  const [rupees, paise = ''] = price.split('.');
  return Number(rupees + paise.padEnd(2, '0'));
}

const timestampInput = string().test(
  'timestamp', 'Enter a valid date and time with an offset.', (value) => {
    if (value === undefined) return true;
    const date = offsetTimestamp.exec(value)?.[1];
    if (!date || date.startsWith('0000-') || !Number.isFinite(Date.parse(value))) return false;
    return new Date(value.slice(0, 10) + 'T00:00:00Z').toISOString().slice(0, 10) === date;
  },
);
const priceInput = string().test(
  'price', 'Enter an INR amount with up to two decimal places.', (value) =>
    value === undefined || (/^\d+(?:\.\d{1,2})?$/.test(value) && priceInPaise(value) <= maxInteger),
);

// Fields an admin may change on an existing event. Seat availability is deliberately absent: it only changes through
// booking, cancellation and the add-seats route, so it always matches the booking records.
const editInput = object({
  eventCode: string().required(),
  name: string().required(),
  venue: string().required(),
  category: string().required(),
  startsAt: timestampInput.required(),
  ticketPrice: priceInput.required(),
}).required().strict();
// Creating adds the length limits, an initial seat count and the rule that the start must be in the future.
const createInput = editInput.shape({
  eventCode: string().required().max(50),
  name: string().required().max(150),
  venue: string().required().max(200),
  category: string().required().max(80),
  startsAt: timestampInput.required().test(
    // The current time comes in through the validation context so tests can control it.
    'future-start', 'Enter a start date and time in the future.', (value, { options }) =>
      Date.parse(value) > options.context?.now,
  ),
  availableSeats: number().required().integer().min(0).max(maxInteger),
});
const eventIdInput = string().required().matches(
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i, 'Enter a valid event ID.',
).strict();
const addSeatsInput = object({
  seats: number().required().integer().min(1).max(maxInteger),
}).required().strict();
const bookInput = object({
  tickets: number().required().integer().min(1),
}).required().strict();

function normalizeEventDetails({ eventCode, name, venue, category, startsAt, ticketPrice }: Record<string, unknown>) {
  return {
    eventCode: typeof eventCode === 'string' ? eventCode.trim() : eventCode,
    name: typeof name === 'string' ? name.trim() : name,
    venue: typeof venue === 'string' ? venue.trim() : venue,
    category: typeof category === 'string' ? category.trim() : category,
    startsAt, ticketPrice,
  };
}

// Maps validation failures to 400 and a duplicate event code to 409. Anything else becomes a generic 500
// so database details never reach the client.
function sendEventWriteError(response: Response, error: unknown, fallback: string) {
  if (error instanceof ValidationError) {
    response.status(400).json({ error: { code: 'VALIDATION_ERROR', message: error.message } });
    return;
  }
  if (error instanceof DatabaseError && error.code === '23505' && error.constraint === 'events_event_code_key') {
    response.status(409).json({
      error: { code: 'EVENT_CODE_EXISTS', message: 'That event code is already in use.' },
    });
    return;
  }
  response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: fallback } });
}

function sendEventNotFound(response: Response) {
  response.status(404).json({ error: { code: 'EVENT_NOT_FOUND', message: 'The event was not found.' } });
}

const searchText = string()
  .test('nonblank', 'Enter a nonblank search filter.', (value) => value === undefined || value.trim() !== '')
  .test('text', 'The search filter contains an unsupported character.', (value) =>
    value === undefined || !value.includes('\u0000'));

// Accepts only the documented filters. Unknown keys are rejected so a misspelled filter is reported instead of
// silently returning every event.
const searchInput = object({
  name: searchText,
  venue: searchText,
  category: searchText,
  startsFrom: timestampInput,
  startsTo: timestampInput,
  minPrice: priceInput,
  maxPrice: priceInput,
}).exact('Use only supported search filters.').required().strict();

type EventRow = {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: Date;
  ticket_price_paise: number;
  available_seats: number;
};

// Public JSON shape for an event. The price is converted from paise back to a two-decimal rupee string.
function serializeEvent(event: EventRow) {
  const rupees = Math.floor(event.ticket_price_paise / 100);
  const paise = String(event.ticket_price_paise % 100).padStart(2, '0');
  return {
    id: event.id,
    eventCode: event.event_code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.starts_at.toISOString(),
    ticketPrice: `${rupees}.${paise}`,
    availableSeats: event.available_seats,
  };
}

/** Builds the events router. The clock is injectable so upcoming and started events are testable. */
export function createEventsRouter(
  getDatabase: () => Pool,
  requireAuth: RequestHandler,
  requireAdmin: RequestHandler,
  now: () => Date = () => new Date(),
) {
  const router = Router();
  router.use(requireAuth);

  // The plain list and the search share one query. Only upcoming events are returned, soonest first.
  router.get(['/', '/search'], async (request, response) => {
    try {
      const filters = await searchInput.validate(request.path === '/' ? {} : request.query);
      if (filters.startsFrom !== undefined && filters.startsTo !== undefined
        && Date.parse(filters.startsFrom) > Date.parse(filters.startsTo)) {
        throw new ValidationError('The start of the date range must be at or before the end.');
      }
      const minPrice = filters.minPrice === undefined ? null : priceInPaise(filters.minPrice);
      const maxPrice = filters.maxPrice === undefined ? null : priceInPaise(filters.maxPrice);
      if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
        throw new ValidationError('The minimum price must be at or below the maximum price.');
      }
      const { rows } = await getDatabase().query<EventRow>(
        `SELECT id, event_code, name, venue, category, starts_at, ticket_price_paise, available_seats
         FROM events
         -- Each filter is optional: a null parameter switches its condition off.
         -- Name and venue use strpos on lowercased text, a case-insensitive substring match where % and _ are
         -- ordinary characters. Category is an exact match and the date and price bounds are inclusive.
         WHERE starts_at > $1
           AND ($2::text IS NULL OR strpos(lower(name), lower($2)) > 0)
           AND ($3::text IS NULL OR strpos(lower(venue), lower($3)) > 0)
           AND ($4::text IS NULL OR category = $4)
           AND ($5::timestamptz IS NULL OR starts_at >= $5)
           AND ($6::timestamptz IS NULL OR starts_at <= $6)
           AND ($7::int IS NULL OR ticket_price_paise >= $7)
           AND ($8::int IS NULL OR ticket_price_paise <= $8)
         ORDER BY starts_at ASC, id ASC`,
        [
          now(), filters.name?.trim(), filters.venue?.trim(), filters.category?.trim(),
          filters.startsFrom, filters.startsTo, minPrice, maxPrice,
        ],
      );
      response.status(200).json({ events: rows.map(serializeEvent) });
    } catch (error) {
      if (error instanceof ValidationError) {
        response.status(400).json({ error: { code: 'VALIDATION_ERROR', message: error.message } });
        return;
      }
      response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Unable to list events.' } });
    }
  });

  router.post('/', requireAdmin, async (request, response) => {
    try {
      const body = request.body ?? {};
      const input = await createInput.validate({
        ...normalizeEventDetails(body),
        availableSeats: body.availableSeats,
      }, { context: { now: now().getTime() } });
      const { rows: [event] } = await getDatabase().query<EventRow>(
        `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, event_code, name, venue, category, starts_at, ticket_price_paise, available_seats`,
        [input.eventCode, input.name, input.venue, input.category, input.startsAt,
          priceInPaise(input.ticketPrice), input.availableSeats],
      );
      response.status(201).json({ event: serializeEvent(event) });
    } catch (error) {
      sendEventWriteError(response, error, 'Unable to create the event.');
    }
  });

  // Booking is open to any signed-in user. The seat and start-time rules live in bookTickets.
  router.post('/:id/book', async (request, response) => {
    try {
      const eventId = await eventIdInput.validate(request.params.id);
      const { tickets } = await bookInput.validate(request.body ?? {});
      const result = await bookTickets(getDatabase(), eventId, response.locals.user.id, tickets, now);
      response.status(201).json(result);
    } catch (error) {
      if (error instanceof BookingError) {
        response.status(error.status).json({ error: { code: error.code, message: error.message } });
        return;
      }
      if (error instanceof ValidationError && error.path === 'tickets') {
        response.status(400).json({ error: {
          code: 'VALIDATION_ERROR',
          message: 'Check your booking details.',
          fields: { tickets: 'Enter a whole number of tickets of at least one.' },
        } });
        return;
      }
      sendEventWriteError(response, error, 'Unable to book tickets.');
    }
  });

  router.put('/:id', requireAdmin, async (request, response) => {
    try {
      const id = await eventIdInput.validate(request.params.id);
      const body = request.body ?? {};
      // Reject instead of ignoring, so a client that tries to set seats directly learns that it cannot.
      if (Object.hasOwn(body, 'availableSeats')) {
        throw new ValidationError('Seat availability cannot be changed through event details.');
      }
      const input = await editInput.validate(normalizeEventDetails(body));
      const { rows: [event] } = await getDatabase().query<EventRow>(
        `UPDATE events
         SET event_code = $2, name = $3, venue = $4, category = $5, starts_at = $6, ticket_price_paise = $7
         WHERE id = $1
         RETURNING id, event_code, name, venue, category, starts_at, ticket_price_paise, available_seats`,
        [id, input.eventCode, input.name, input.venue, input.category, input.startsAt, priceInPaise(input.ticketPrice)],
      );
      if (!event) {
        sendEventNotFound(response);
        return;
      }
      response.status(200).json({ event: serializeEvent(event) });
    } catch (error) {
      sendEventWriteError(response, error, 'Unable to update the event.');
    }
  });

  // An event with any booking, confirmed or cancelled, cannot be deleted: its history must stay intact.
  router.delete('/:id', requireAdmin, async (request, response) => {
    try {
      const id = await eventIdInput.validate(request.params.id);
      const outcome = await withTransaction(getDatabase(), async (client) => {
        // Lock the event first so a booking cannot slip in between the history check and the delete.
        const { rowCount } = await client.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [id]);
        if (rowCount === 0) return 'missing';

        // Read after the lock so a booking committed by the previous lock owner is visible.
        const { rows: [{ has_bookings }] } = await client.query<{ has_bookings: boolean }>(
          'SELECT EXISTS (SELECT 1 FROM bookings WHERE event_id = $1) AS has_bookings',
          [id],
        );
        if (has_bookings) return 'has-bookings';

        await client.query('DELETE FROM events WHERE id = $1', [id]);
        return 'deleted';
      });
      if (outcome === 'missing') {
        sendEventNotFound(response);
        return;
      }
      if (outcome === 'has-bookings') {
        response.status(409).json({
          error: { code: 'EVENT_HAS_BOOKINGS', message: 'This event has booking history and cannot be deleted.' },
        });
        return;
      }
      response.status(204).end();
    } catch (error) {
      sendEventWriteError(response, error, 'Unable to delete the event.');
    }
  });

  // Adds seats to an event. The total capacity (available plus confirmed tickets) must stay within the 32-bit
  // limit, because cancelling a booking later returns its tickets to the available count.
  router.post('/:id/add-seats', requireAdmin, async (request, response) => {
    try {
      const id = await eventIdInput.validate(request.params.id);
      const { seats } = await addSeatsInput.validate(request.body);
      const event = await withTransaction(getDatabase(), async (client) => {
        const { rows: [target] } = await client.query<Pick<EventRow, 'available_seats'>>(
          'SELECT available_seats FROM events WHERE id = $1 FOR UPDATE',
          [id],
        );
        if (!target) return undefined;

        // A separate statement sees bookings committed while the event lock was held elsewhere.
        const { rows: [{ reserved }] } = await client.query<{ reserved: string }>(
          "SELECT COALESCE(SUM(tickets), 0)::text AS reserved FROM bookings WHERE event_id = $1 AND status = 'confirmed'",
          [id],
        );
        const capacity = BigInt(target.available_seats) + BigInt(reserved) + BigInt(seats);
        if (capacity > BigInt(maxInteger)) {
          throw new ValidationError('Adding that many seats would exceed the availability limit.');
        }
        const { rows: [updated] } = await client.query<EventRow>(
          `UPDATE events SET available_seats = available_seats + $2::int WHERE id = $1
           RETURNING id, event_code, name, venue, category, starts_at, ticket_price_paise, available_seats`,
          [id, seats],
        );
        return updated;
      });
      if (!event) {
        sendEventNotFound(response);
        return;
      }
      response.status(200).json({ event: serializeEvent(event) });
    } catch (error) {
      sendEventWriteError(response, error, 'Unable to add seats.');
    }
  });

  return router;
}
