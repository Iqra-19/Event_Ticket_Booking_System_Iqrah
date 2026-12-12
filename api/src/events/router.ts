import { Router, type RequestHandler } from 'express';
import { DatabaseError, type Pool } from 'pg';
import { number, object, string, ValidationError } from 'yup';

const maxInteger = 2_147_483_647;
const offsetTimestamp = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

function priceInPaise(price: string): number {
  const [rupees, paise = ''] = price.split('.');
  return Number(rupees + paise.padEnd(2, '0'));
}

const createInput = object({
  eventCode: string().required(),
  name: string().required(),
  venue: string().required(),
  category: string().required(),
  startsAt: string().required().test('timestamp', 'Enter a valid start time with an offset.', (value) => {
    const date = offsetTimestamp.exec(value)?.[1];
    if (!date || date.startsWith('0000-') || !Number.isFinite(Date.parse(value))) return false;
    return new Date(value.slice(0, 10) + 'T00:00:00Z').toISOString().slice(0, 10) === date;
  }),
  ticketPrice: string().required().test('price', 'Enter an INR amount with up to two decimal places.', (value) =>
    /^\d+(?:\.\d{1,2})?$/.test(value) && priceInPaise(value) <= maxInteger),
  availableSeats: number().required().integer().min(0).max(maxInteger),
}).required().strict();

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

export function createEventsRouter(getDatabase: () => Pool, requireAuth: RequestHandler, requireAdmin: RequestHandler) {
  const router = Router();
  router.use(requireAuth);

  router.post('/', requireAdmin, async (request, response) => {
    try {
      const { eventCode, name, venue, category, startsAt, ticketPrice, availableSeats } = request.body ?? {};
      const input = await createInput.validate({
        eventCode: typeof eventCode === 'string' ? eventCode.trim() : eventCode,
        name: typeof name === 'string' ? name.trim() : name,
        venue: typeof venue === 'string' ? venue.trim() : venue,
        category: typeof category === 'string' ? category.trim() : category,
        startsAt, ticketPrice, availableSeats,
      });
      const { rows: [event] } = await getDatabase().query<EventRow>(
        `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, event_code, name, venue, category, starts_at, ticket_price_paise, available_seats`,
        [input.eventCode, input.name, input.venue, input.category, input.startsAt,
          priceInPaise(input.ticketPrice), input.availableSeats],
      );
      const rupees = Math.floor(event.ticket_price_paise / 100);
      const paise = String(event.ticket_price_paise % 100).padStart(2, '0');
      response.status(201).json({ event: {
        id: event.id,
        eventCode: event.event_code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: event.starts_at.toISOString(),
        ticketPrice: `${rupees}.${paise}`,
        availableSeats: event.available_seats,
      } });
    } catch (error) {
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
      response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Unable to create the event.' } });
    }
  });

  return router;
}
