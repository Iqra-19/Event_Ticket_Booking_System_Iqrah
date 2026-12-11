import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import type { PoolClient } from 'pg';
import { expect, test } from 'vitest';
import { createDatabasePool } from '../src/database.ts';

test('the dedicated PostgreSQL test database returns numeric ok = 1', async () => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const pool = createDatabasePool({ NODE_ENV: 'test', TEST_DATABASE_URL });
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query('BEGIN READ ONLY');
    const result = await client.query<{ ok: number }>('SELECT 1 AS ok');
    await client.query('ROLLBACK');
    expect(result.rows).toEqual([{ ok: 1 }]);
  } catch (error) {
    if (error instanceof Error && error.name === 'AssertionError') throw error;
    throw new Error('The read-only PostgreSQL test query failed.');
  } finally {
    client?.release(true);
    await pool.end();
  }
}, 20_000);
