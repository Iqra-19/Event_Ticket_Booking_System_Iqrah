import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { expect, test, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { createEventFixtures } from './support/event-fixtures.ts';

test('Story 4 T004 lists strictly upcoming events in start and ID order', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const fixtures = createEventFixtures(TEST_DATABASE_URL);
  const now = new Date('2060-06-20T13:00:00.000Z');
  vi.setSystemTime(now);
  try {
    const { rows: [{ id: subject }] } = await fixtures.pool.query<{ id: string }>(
      "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'customer') RETURNING id",
      ['Event test account', fixtures.uniqueEmail(), 'fixture-not-used-for-password-authentication'],
    );
    const token = jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject, expiresIn: 3600 });
    const [firstId, secondId] = [randomUUID(), randomUUID()].sort();
    const seeds = [
      { id: randomUUID(), offset: 2, seats: 2 },
      { id: secondId, offset: 1, seats: 0 },
      { id: randomUUID(), offset: 0, seats: 3 },
      { id: firstId, offset: 1, seats: 4 },
      { id: randomUUID(), offset: -1, seats: 5 },
    ].map((seed) => ({
      ...seed,
      eventCode: fixtures.uniqueEventCode(),
      startsAt: new Date(now.getTime() + seed.offset).toISOString(),
    }));
    await fixtures.pool.query(
      `INSERT INTO events (id, event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
       SELECT id, event_code, 'Upcoming fixture', 'Concert Hall', 'Music', starts_at, 12550, available_seats
       FROM unnest($1::uuid[], $2::text[], $3::timestamptz[], $4::integer[])
         AS seed(id, event_code, starts_at, available_seats)`,
      [seeds.map(({ id }) => id), seeds.map(({ eventCode }) => eventCode),
        seeds.map(({ startsAt }) => startsAt), seeds.map(({ seats }) => seats)],
    );

    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .get('/api/events').set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
    const { events } = response.body;
    expect(Array.isArray(events)).toBe(true);
    const ownedIds = new Set<string>(seeds.map(({ id }) => id));
    expect(events.filter(({ id }: { id: string }) => ownedIds.has(id)))
      .toEqual([seeds[3], seeds[1], seeds[0]].map(({ id, eventCode, startsAt, seats }) => ({
        id, eventCode, startsAt, name: 'Upcoming fixture', venue: 'Concert Hall',
        category: 'Music', ticketPrice: '125.50', availableSeats: seats,
      })));
  } finally {
    vi.useRealTimers();
    await fixtures.close();
  }
}, 60_000);

test.each([undefined, 'Bearer not-a-jwt'])('Story 4 T004 rejects an invalid session (%s)', async (authorization) => {
  const call = request(createApp()).get('/api/events');
  if (authorization) call.set('Authorization', authorization);
  const response = await call;
  expect(response.status).toBe(401);
  expect(response.body.error).toMatchObject({ code: 'UNAUTHENTICATED' });
});
