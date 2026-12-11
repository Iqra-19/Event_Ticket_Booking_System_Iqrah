import { randomBytes, randomUUID } from 'node:crypto';
import { createDatabasePool } from '../../src/database.ts';

export function createAuthFixtures(testDatabaseUrl: string | undefined) {
  const pool = createDatabasePool({ NODE_ENV: 'test', TEST_DATABASE_URL: testDatabaseUrl });
  const signingSecret = randomBytes(32).toString('hex');
  const ownedEmails: string[] = [];

  function uniqueEmail(): string {
    const email = `auth-${randomUUID()}@example.test`;
    ownedEmails.push(email);
    return email;
  }

  async function close(): Promise<void> {
    try {
      if (ownedEmails.length > 0) {
        await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [ownedEmails]);
      }
    } finally {
      await pool.end();
    }
  }

  return { pool, signingSecret, uniqueEmail, close };
}
