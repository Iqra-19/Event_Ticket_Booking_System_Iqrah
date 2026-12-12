import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { createEventFixtures } from './support/event-fixtures.ts';

function editFixtures() {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  return createEventFixtures(TEST_DATABASE_URL);
}

async function signIn(fixtures: ReturnType<typeof editFixtures>, role: 'admin' | 'customer') {
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
    ['Event edit test account', fixtures.uniqueEmail(), 'fixture-not-used-for-password-authentication', role],
  );
  return `Bearer ${jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject: id, expiresIn: 3600 })}`;
}

async function seedEvent(fixtures: ReturnType<typeof editFixtures>, eventCode: string) {
  const { rows } = await fixtures.pool.query<{ id: string }>(
    `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
     VALUES ($1, 'Original name', 'Original venue', 'Original category', '2030-06-20T13:00:00Z', 12550, 17)
     RETURNING *`,
    [eventCode],
  );
  return rows[0];
}

const changes = {
  name: '  Updated name  ', venue: '  Updated venue  ', category: '  Updated category  ',
  startsAt: '2030-06-21T20:30:00+05:30', ticketPrice: '250.5',
};

test('Story 4 T010 edits event details, can retain or change its code, and preserves seats', async () => {
  const fixtures = editFixtures();
  try {
    const admin = await signIn(fixtures, 'admin');
    const eventCode = fixtures.uniqueEventCode().toUpperCase();
    const { id } = await seedEvent(fixtures, eventCode);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const edit = (code: string) => client.put(`/api/events/${id}`).set('Authorization', admin)
      .send({ ...changes, eventCode: `  ${code}  ` });
    const expected = {
      id, eventCode, name: 'Updated name', venue: 'Updated venue', category: 'Updated category',
      startsAt: '2030-06-21T15:00:00.000Z', ticketPrice: '250.50', availableSeats: 17,
    };
    const sameCode = await edit(eventCode);
    expect(sameCode.status).toBe(200);
    expect(sameCode.body).toEqual({ event: expected });

    const newCode = fixtures.uniqueEventCode();
    const changedCode = await edit(newCode);
    expect(changedCode.status).toBe(200);
    expect(changedCode.body).toEqual({ event: { ...expected, eventCode: newCode } });
    const { rows } = await fixtures.pool.query('SELECT * FROM events WHERE id = $1', [id]);
    expect(rows).toEqual([{
      id, event_code: newCode, name: expected.name, venue: expected.venue, category: expected.category,
      starts_at: new Date(expected.startsAt), ticket_price_paise: 25050, available_seats: 17,
    }]);
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 4 T010 rejects invalid, conflicting, missing, and unauthorized edits without writing', async () => {
  const fixtures = editFixtures();
  try {
    const admin = await signIn(fixtures, 'admin');
    const customer = await signIn(fixtures, 'customer');
    const code = fixtures.uniqueEventCode();
    const otherCode = fixtures.uniqueEventCode();
    const target = await seedEvent(fixtures, code);
    const other = await seedEvent(fixtures, otherCode);
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const body = { ...changes, eventCode: code };
    const cases = [
      { label: 'missing required field', patch: { name: undefined }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'invalid date', patch: { startsAt: '2030-02-30T12:00:00Z' }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'negative price', patch: { ticketPrice: '-1' }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'submitted seats', patch: { availableSeats: 0 }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'null seats', patch: { availableSeats: null }, status: 400, code: 'VALIDATION_ERROR' },
      { label: 'equivalent code', patch: { eventCode: ` ${otherCode.toUpperCase()} ` }, status: 409, code: 'EVENT_CODE_EXISTS' },
      { label: 'malformed ID', id: 'not-an-id', status: 400, code: 'VALIDATION_ERROR' },
      { label: 'missing event', id: randomUUID(), status: 404, code: 'EVENT_NOT_FOUND' },
      { label: 'no session', auth: null, status: 401, code: 'UNAUTHENTICATED' },
      { label: 'customer session', auth: customer, status: 403, code: 'FORBIDDEN' },
    ];
    for (const scenario of cases) {
      const call = client.put(`/api/events/${scenario.id ?? target.id}`).send({ ...body, ...scenario.patch });
      const authorization = scenario.auth === undefined ? admin : scenario.auth;
      if (authorization) call.set('Authorization', authorization);
      const response = await call;
      expect.soft(response.status, scenario.label).toBe(scenario.status);
      expect.soft(response.body.error, scenario.label).toMatchObject({
        code: scenario.code, message: expect.stringMatching(/\S/),
      });
    }
    const { rows } = await fixtures.pool.query('SELECT * FROM events WHERE id = ANY($1::uuid[])', [[target.id, other.id]]);
    expect(rows).toHaveLength(2);
    expect(rows).toEqual(expect.arrayContaining([target, other]));
  } finally {
    await fixtures.close();
  }
}, 60_000);
