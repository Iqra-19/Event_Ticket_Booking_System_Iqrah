import { setTimeout } from 'node:timers/promises';
import type { Pool } from 'pg';
import { createEventFixtures } from './event-fixtures.ts';

export async function waitForBlockedTransaction(pool: Pool, blockerPid: number): Promise<void> {
  const deadline = performance.now() + 10_000;
  do {
    const { rows: [{ waiting }] } = await pool.query<{ waiting: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM pg_stat_activity
         WHERE datname = current_database() AND $1 = ANY(pg_blocking_pids(pid))
       ) AS waiting`,
      [blockerPid],
    );
    if (waiting) return;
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
