import type { Pool, PoolClient } from 'pg';
import { expect, test, vi } from 'vitest';
import { bookTickets } from '../src/bookings/book.ts';
import { withTransaction } from '../src/database/transaction.ts';

test.each([
  ['booking', (pool: Pool) => bookTickets(pool, 'event', 'customer', 1, () => new Date())],
  ['shared transaction', (pool: Pool) => withTransaction(pool, (client) => client.query('SELECT 1'))],
] as const)('Story 5 starts the %s at explicit READ COMMITTED before any work', async (_path, run) => {
  const failure = new Error('Database operation failed');
  const query = vi.fn()
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(failure)
    .mockResolvedValueOnce(undefined);
  const release = vi.fn();
  const client = { query, release } as unknown as PoolClient;
  const pool = { connect: vi.fn().mockResolvedValue(client) } as unknown as Pool;

  await expect(run(pool)).rejects.toBe(failure);
  expect(query).toHaveBeenNthCalledWith(1, 'BEGIN ISOLATION LEVEL READ COMMITTED');
  expect(query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(release).toHaveBeenCalledExactlyOnceWith(false);
});
