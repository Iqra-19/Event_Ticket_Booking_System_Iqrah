// Runs a unit of work inside one database transaction with commit, rollback and connection cleanup.

import type { Pool, PoolClient } from 'pg';

/**
 * Commits when the operation resolves and rolls back when it throws. READ COMMITTED is enough because callers
 * take explicit row locks (SELECT ... FOR UPDATE) on the rows they change.
 */
export async function withTransaction<T>(pool: Pool, operation: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let discardClient = false;
  try {
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // A failed ROLLBACK means the connection is broken, so destroy it instead of returning it to the pool.
      discardClient = true;
    }
    throw error;
  } finally {
    client.release(discardClient);
  }
}
