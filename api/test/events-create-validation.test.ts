import express from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { expect, test, vi } from 'vitest';
import { createEventsRouter } from '../src/events/router.ts';

const now = new Date('2030-06-20T13:00:00.000Z');
const details = {
  eventCode: 'MUSIC', name: 'Concert', venue: 'Main hall', category: 'Music',
  startsAt: '2030-06-20T18:30:00.001+05:30', ticketPrice: '125.50', availableSeats: 12,
};

function createClient() {
  const query = vi.fn().mockResolvedValue({
    rows: [{
      id: 'event-id', event_code: details.eventCode, name: details.name, venue: details.venue,
      category: details.category, starts_at: new Date(details.startsAt), ticket_price_paise: 12550,
      available_seats: details.availableSeats,
    }],
  });
  const app = express();
  app.use(express.json());
  app.use('/api/events', createEventsRouter(
    () => ({ query } as unknown as Pool),
    (_request, _response, next) => next(),
    (_request, _response, next) => next(),
    () => now,
  ));
  return { client: request(app), query };
}

test.each([
  ['past start', { startsAt: '2030-06-20T12:59:59.999Z' }],
  ['equal start', { startsAt: '2030-06-20T18:30:00+05:30' }],
  ['long code', { eventCode: 'E'.repeat(51) }],
  ['long name', { name: 'N'.repeat(151) }],
  ['long venue', { venue: 'V'.repeat(201) }],
  ['long category', { category: 'C'.repeat(81) }],
  ['numeric name', { name: 123 }],
  ['numeric price', { ticketPrice: 2.5 }],
  ['text seat count', { availableSeats: '12' }],
])('T017 rejects %s before insert', async (_scenario, change) => {
  const { client, query } = createClient();
  const response = await client.post('/api/events').send({ ...details, ...change });
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('VALIDATION_ERROR');
  expect(query).not.toHaveBeenCalled();
});

test('T017 accepts inclusive limits after trimming with a future start', async () => {
  const { client, query } = createClient();
  const eventCode = 'E'.repeat(50);
  const name = 'N'.repeat(150);
  const venue = 'V'.repeat(200);
  const category = 'C'.repeat(80);
  const response = await client.post('/api/events').send({
    ...details, eventCode: ` ${eventCode} `, name, venue, category,
    ticketPrice: '21474836.47', availableSeats: 2_147_483_647,
  });
  expect(response.status).toBe(201);
  expect(query).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('INSERT INTO events'), [
    eventCode, name, venue, category, details.startsAt, 2_147_483_647, 2_147_483_647,
  ]);
});
