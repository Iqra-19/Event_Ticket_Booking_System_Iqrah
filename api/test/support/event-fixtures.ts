import { randomUUID } from 'node:crypto';
import { createAuthFixtures } from './auth-fixtures.ts';

export function createEventFixtures(testDatabaseUrl: string | undefined) {
  const { pool, signingSecret, uniqueEmail, close: closeAuthFixtures } = createAuthFixtures(testDatabaseUrl);
  const ownedEventCodes: string[] = [];

  function uniqueEventCode(): string {
    const code = `event-${randomUUID()}`;
    ownedEventCodes.push(code);
    return code;
  }

  async function close(): Promise<void> {
    try {
      if (ownedEventCodes.length > 0) {
        await pool.query('DELETE FROM events WHERE lower(event_code) = ANY($1::text[])', [ownedEventCodes]);
      }
    } finally {
      await closeAuthFixtures();
    }
  }

  return { pool, signingSecret, uniqueEmail, uniqueEventCode, close };
}
