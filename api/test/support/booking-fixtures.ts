import { createEventFixtures } from './event-fixtures.ts';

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
