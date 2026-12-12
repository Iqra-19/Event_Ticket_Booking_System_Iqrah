import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import { parse } from 'dotenv';
import jwt from 'jsonwebtoken';
import type { Pool } from 'pg';
import { createEventFixtures } from './event-fixtures.ts';

export async function waitForBlockedTransaction(pool: Pool, blockerPid: number): Promise<number> {
  const deadline = performance.now() + 10_000;
  do {
    const { rows: [blocked] } = await pool.query<{ pid: number }>(
      `SELECT pid FROM pg_stat_activity
       WHERE datname = current_database() AND $1 = ANY(pg_blocking_pids(pid))
       LIMIT 1`,
      [blockerPid],
    );
    if (blocked) return blocked.pid;
    await setTimeout(50);
  } while (performance.now() < deadline);
  throw new Error('The fixture transaction did not block a query before the deadline.');
}

export function createBookingFixtures(testDatabaseUrl: string | undefined) {
  const events = createEventFixtures(testDatabaseUrl);
  const ownedEventCodes: string[] = [];

  function uniqueEventCode(): string {
    const code = events.uniqueEventCode();
    ownedEventCodes.push(code);
    return code;
  }

  async function close(): Promise<void> {
    try {
      if (ownedEventCodes.length > 0) {
        await events.pool.query(
          `DELETE FROM bookings USING events
           WHERE bookings.event_id = events.id AND lower(events.event_code) = ANY($1::text[])`,
          [ownedEventCodes],
        );
      }
    } finally {
      await events.close();
    }
  }

  return { ...events, uniqueEventCode, close };
}

export function bookingFixtures() {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../../.env', import.meta.url)));
  return createBookingFixtures(TEST_DATABASE_URL);
}

export async function createAccount(fixtures: ReturnType<typeof bookingFixtures>, role: 'customer' | 'admin' = 'customer') {
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
    ['Booking test account', fixtures.uniqueEmail(), 'fixture-not-used-for-password-authentication', role],
  );
  const token = jwt.sign({}, fixtures.signingSecret, { algorithm: 'HS256', subject: id, expiresIn: 3600 });
  return { id, token };
}

export async function createEvent(
  fixtures: ReturnType<typeof bookingFixtures>,
  seats: number,
  priceInPaise = 50000,
  startsAt = new Date(Date.now() + 3_600_000),
) {
  const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
    `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [fixtures.uniqueEventCode(), 'Booking test event', 'Hall', 'Music', startsAt, priceInPaise, seats],
  );
  return id;
}
