import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { Pool, type PoolClient } from 'pg';
import { expect, test } from 'vitest';

function branchEndpoint(connectionString: string | undefined): string {
  if (!connectionString) throw new Error('Both database URLs are required to verify test isolation.');
  try {
    return new URL(connectionString).hostname.replace(/-pooler\./, '.');
  } catch {
    throw new Error('A database URL is invalid.');
  }
}

test('Story 4 T001 installs the events schema on the dedicated Neon test branch', async () => {
  const { DATABASE_URL, TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  const testEndpoint = branchEndpoint(TEST_DATABASE_URL);
  if (!testEndpoint.endsWith('.neon.tech') || testEndpoint === branchEndpoint(DATABASE_URL)) {
    throw new Error('The configured test endpoint must be a distinct Neon endpoint.');
  }

  const pool = new Pool({ connectionString: TEST_DATABASE_URL, connectionTimeoutMillis: 10_000 });
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query('BEGIN READ ONLY');
    const relations = await client.query(
      "SELECT to_regclass('public.users')::text AS users, to_regclass('public.events')::text AS events",
    );
    expect(relations.rows[0].users, 'The test branch has the users schema prerequisite').toBe('users');
    expect(relations.rows[0].events, 'The test branch has the events table').toBe('events');

    const columns = await client.query(
      `SELECT column_name, data_type, is_nullable, column_default, datetime_precision
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'events'`,
    );
    expect(columns.rows).toHaveLength(8);
    for (const [column_name, data_type] of [
      ['id', 'uuid'],
      ['event_code', 'text'],
      ['name', 'text'],
      ['venue', 'text'],
      ['category', 'text'],
      ['starts_at', 'timestamp with time zone'],
      ['ticket_price_paise', 'integer'],
      ['available_seats', 'integer'],
    ]) {
      expect(columns.rows).toContainEqual(expect.objectContaining({ column_name, data_type, is_nullable: 'NO' }));
    }
    expect(columns.rows).toContainEqual(expect.objectContaining({ column_name: 'id', column_default: 'gen_random_uuid()' }));
    expect(columns.rows).toContainEqual(expect.objectContaining({ column_name: 'starts_at', datetime_precision: 3 }));

    const checks = await client.query(
      `SELECT pg_get_constraintdef(oid) AS definition
       FROM pg_constraint WHERE conrelid = 'public.events'::regclass`,
    );
    expect(checks.rows).toEqual(expect.arrayContaining([
      { definition: 'PRIMARY KEY (id)' },
      { definition: 'CHECK ((ticket_price_paise >= 0))' },
      { definition: 'CHECK ((available_seats >= 0))' },
    ]));

    const indexes = await client.query(
      "SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'events'",
    );
    expect(indexes.rows).toEqual(expect.arrayContaining([
      { indexname: 'events_event_code_key', indexdef: expect.stringMatching(/CREATE UNIQUE INDEX .+ \(lower\(event_code\)\)$/) },
      { indexname: 'events_starts_at_idx', indexdef: expect.stringMatching(/CREATE INDEX .+ \(starts_at\)$/) },
    ]));
    await client.query('ROLLBACK');
  } catch (error) {
    if (error instanceof Error && error.name === 'AssertionError') throw error;
    const code = (error as { code?: unknown } | null)?.code;
    const safeCode = typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? ` (${code})` : '';
    throw new Error(`The read-only events schema query failed${safeCode}.`);
  } finally {
    client?.release(true);
    await pool.end();
  }
}, 20_000);
