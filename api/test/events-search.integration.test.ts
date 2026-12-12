import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { expect, test, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { createEventFixtures } from './support/event-fixtures.ts';

function searchFixtures() {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  return createEventFixtures(TEST_DATABASE_URL);
}

async function signIn(fixtures: ReturnType<typeof searchFixtures>) {
  const { rows: [{ id: subject }] } = await fixtures.pool.query<{ id: string }>(
    "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'customer') RETURNING id",
    ['Event search test account', fixtures.uniqueEmail(), 'fixture-not-used-for-password-authentication'],
  );
  return jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject, expiresIn: 3600 });
}

test('Story 4 T006 searches the upcoming catalog by each filter and their intersection', async () => {
  const fixtures = searchFixtures();
  const marker = randomUUID();
  const dateFrom = '2061-06-20T08:30:00.000Z';
  const dateTo = '2061-06-20T12:00:00.000Z';
  vi.setSystemTime(new Date('2061-06-20T08:00:00.000Z'));
  try {
    const token = await signIn(fixtures);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const category = `Music ${marker}`;
    const name = `Summer JAZZ%_ Show ${marker}`;
    const venue = `Main HALL_% ${marker}`;
    const seeds = [
      { key: 'upper', name, venue, category, startsAt: dateTo, price: 20000, seats: 4 },
      { key: 'past', name, venue, category, startsAt: '2061-06-20T07:59:59.999Z', price: 15000, seats: 4 },
      { key: 'lower', name, venue, category, startsAt: dateFrom, price: 10000, seats: 0 },
      {
        key: 'decoy', name: `Summer JAZZXY Show ${marker}`, venue: `Main HALLXY ${marker}`,
        category: category.toLowerCase(), startsAt: '2061-06-20T12:00:00.001Z', price: 9999, seats: 4,
      },
    ].map((seed) => ({ ...seed, eventCode: fixtures.uniqueEventCode() }));
    await fixtures.pool.query(
      `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::timestamptz[], $6::int[], $7::int[])`,
      [seeds.map((seed) => seed.eventCode), seeds.map((seed) => seed.name), seeds.map((seed) => seed.venue),
        seeds.map((seed) => seed.category), seeds.map((seed) => seed.startsAt),
        seeds.map((seed) => seed.price), seeds.map((seed) => seed.seats)],
    );
    const search = (filters: Record<string, string>) => client.get('/api/events/search')
      .set('Authorization', `Bearer ${token}`).query(filters);
    const codes = new Map(seeds.map((seed) => [seed.eventCode, seed.key]));
    const cases: Array<[string, Record<string, string>, string[]]> = [
      ['no filters', {}, ['lower', 'upper', 'decoy']],
      ['literal name substring', { name: 'jazz%_' }, ['lower', 'upper']],
      ['literal venue substring', { venue: 'hall_%' }, ['lower', 'upper']],
      ['trimmed exact category', { category: `  ${category}  ` }, ['lower', 'upper']],
      ['inclusive start minimum with offset', { startsFrom: '2061-06-20T14:00:00+05:30' }, ['lower', 'upper', 'decoy']],
      ['inclusive start maximum', { startsTo: dateTo }, ['lower', 'upper']],
      ['inclusive price minimum', { minPrice: '100' }, ['lower', 'upper']],
      ['inclusive price maximum', { maxPrice: '100.00' }, ['lower', 'decoy']],
      ['combined intersection', {
        name: 'jazz%_', venue: 'hall_%', category, startsFrom: dateFrom, startsTo: dateTo,
        minPrice: '150', maxPrice: '200.00',
      }, ['upper']],
    ];
    for (const [scenario, filters, expected] of cases) {
      const response = await search(filters);
      expect(response.status, scenario).toBe(200);
      const result = response.body.events as Array<{ eventCode: string }>;
      expect(result.map(({ eventCode }) => codes.get(eventCode)).filter(Boolean), scenario).toEqual(expected);
      if (scenario === 'literal name substring') {
        expect(result).toEqual(expect.arrayContaining([expect.objectContaining({
          eventCode: seeds[2].eventCode, name, venue, category, startsAt: dateFrom,
          ticketPrice: '100.00', availableSeats: 0,
        })]));
      }
    }
  } finally {
    vi.useRealTimers();
    await fixtures.close();
  }
}, 60_000);

test('Story 4 T006 returns an empty list when no event matches', async () => {
  const fixtures = searchFixtures();
  try {
    const token = await signIn(fixtures);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .get('/api/events/search').set('Authorization', `Bearer ${token}`).query({ name: randomUUID() });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ events: [] });
  } finally {
    await fixtures.close();
  }
}, 60_000);

test.each([undefined, 'Bearer not-a-jwt'])('Story 4 T006 rejects an invalid session (%s)', async (authorization) => {
  const call = request(createApp()).get('/api/events/search');
  if (authorization) call.set('Authorization', authorization);
  const response = await call;
  expect(response.status).toBe(401);
  expect(response.body.error).toMatchObject({ code: 'UNAUTHENTICATED' });
});

test('Story 4 T007 rejects invalid filters and independently reversed ranges', async () => {
  const fixtures = searchFixtures();
  try {
    const token = await signIn(fixtures);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const cases: Array<[string, string, RegExp]> = [
      ['malformed lower date', 'startsFrom=tomorrow', /date and time/i],
      ['upper date missing an offset', 'startsTo=2061-06-20T09:00:00', /offset/i],
      ['negative minimum price', 'minPrice=-1', /INR amount/i],
      ['over-precision maximum price', 'maxPrice=1.001', /INR amount/i],
      ['repeated text filter', 'name=jazz&name=blues', /name/i],
      ['repeated bound', 'minPrice=1&minPrice=2', /minPrice/i],
      ['unknown filter', 'order=price', /search filter/i],
      ['structured filter', 'name%5Bcontains%5D=jazz', /search filter|name/i],
      ['blank category', 'category=%20', /nonblank/i],
      ['unsupported text character', 'venue=hall%00', /unsupported/i],
      ['reversed date instants', 'startsFrom=2061-06-20T10:00:00Z&startsTo=2061-06-20T11:00:00%2B02:00', /start.*end/i],
      ['reversed numeric prices', 'minPrice=10&maxPrice=2.00', /minimum.*maximum/i],
    ];
    for (const [scenario, query, message] of cases) {
      const response = await client.get(`/api/events/search?${query}`).set('Authorization', `Bearer ${token}`);
      expect.soft(response.status, scenario).toBe(400);
      expect.soft(response.body.error, scenario).toMatchObject({
        code: 'VALIDATION_ERROR', message: expect.stringMatching(message),
      });
    }
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 4 T007 accepts equal timestamp and price bounds and includes the matching event', async () => {
  const fixtures = searchFixtures();
  vi.setSystemTime(new Date('2061-06-20T08:00:00.000Z'));
  try {
    const token = await signIn(fixtures);
    const eventCode = fixtures.uniqueEventCode();
    await fixtures.pool.query(
      `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
       VALUES ($1, $1, 'Concert Hall', 'Music', '2061-06-20T09:00:00Z', 200, 1)`, [eventCode],
    );
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .get('/api/events/search').set('Authorization', `Bearer ${token}`).query({
        name: eventCode, startsFrom: '2061-06-20T10:00:00+01:00', startsTo: '2061-06-20T09:00:00Z',
        minPrice: '2.00', maxPrice: '2',
      });
    expect(response.status).toBe(200);
    expect(response.body.events).toEqual([expect.objectContaining({ eventCode, ticketPrice: '2.00' })]);
  } finally {
    vi.useRealTimers();
    await fixtures.close();
  }
}, 60_000);
