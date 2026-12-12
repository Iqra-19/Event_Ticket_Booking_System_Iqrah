import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { createEventFixtures } from './support/event-fixtures.ts';

function eventFixtures() {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  return createEventFixtures(TEST_DATABASE_URL);
}

async function signIn(fixtures: ReturnType<typeof eventFixtures>, role: 'admin' | 'customer') {
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
    ['Event test account', fixtures.uniqueEmail(), 'fixture-not-used-for-password-authentication', role],
  );
  return jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject: id, expiresIn: 3600 });
}

function eventDetails(eventCode: string) {
  return {
    eventCode,
    name: '  Live Music  ',
    venue: '  Concert Hall  ',
    category: '  Music  ',
    startsAt: '2030-06-20T18:30:00+05:30',
    ticketPrice: '125.5',
    availableSeats: 0,
  };
}

test('Story 4 T002 an admin creates an event', async () => {
  const fixtures = eventFixtures();
  try {
    const token = await signIn(fixtures, 'admin');
    const eventCode = fixtures.uniqueEventCode().toUpperCase();
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(eventDetails(`  ${eventCode}  `));

    expect(response.status).toBe(201);
    const id: string = response.body.event.id;
    expect(id).toMatch(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
    expect(response.body).toEqual({ event: {
      id, eventCode, name: 'Live Music', venue: 'Concert Hall', category: 'Music',
      startsAt: '2030-06-20T13:00:00.000Z', ticketPrice: '125.50', availableSeats: 0,
    } });
    const { rows } = await fixtures.pool.query('SELECT * FROM events WHERE id = $1', [id]);
    expect(rows).toEqual([{
      id, event_code: eventCode, name: 'Live Music', venue: 'Concert Hall', category: 'Music',
      starts_at: new Date('2030-06-20T13:00:00.000Z'), ticket_price_paise: 12550, available_seats: 0,
    }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test.each([
  { scenario: 'missing credentials', status: 401, errorCode: 'UNAUTHENTICATED' },
  { scenario: 'invalid credentials', status: 401, errorCode: 'UNAUTHENTICATED' },
  { scenario: 'customer credentials', status: 403, errorCode: 'FORBIDDEN' },
])('Story 4 T002 rejects $scenario without creating an event', async ({ scenario, status, errorCode }) => {
  const fixtures = eventFixtures();
  try {
    const eventCode = fixtures.uniqueEventCode();
    const call = request(createApp(fixtures.pool, fixtures.signingSecret))
      .post('/api/events')
      .send(eventDetails(eventCode));
    if (scenario === 'customer credentials') {
      call.set('Authorization', `Bearer ${await signIn(fixtures, 'customer')}`);
    }
    if (scenario === 'invalid credentials') call.set('Authorization', 'Bearer not-a-jwt');

    const response = await call;
    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ error: { code: errorCode } });
    const { rows } = await fixtures.pool.query('SELECT id FROM events WHERE event_code = $1', [eventCode]);
    expect(rows).toEqual([]);
  } finally {
    await fixtures.close();
  }
}, 60_000);
