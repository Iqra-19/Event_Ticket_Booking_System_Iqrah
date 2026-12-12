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

test('Story 5 T001 installs the bookings schema on the dedicated Neon test branch', async () => {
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
    const { rows: [relations] } = await client.query(
      `SELECT to_regclass('public.users')::text AS users,
              to_regclass('public.events')::text AS events,
              to_regclass('public.bookings')::text AS bookings`,
    );
    expect(relations.users, 'The test branch has the users schema prerequisite').toBe('users');
    expect(relations.events, 'The test branch has the events schema prerequisite').toBe('events');
    expect(relations.bookings, 'The test branch has the bookings table').toBe('bookings');

    const columns = await client.query(
      `SELECT column_name, data_type, is_nullable, column_default, datetime_precision
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'bookings'`,
    );
    expect(columns.rows).toHaveLength(8);
    for (const [column_name, data_type] of [
      ['id', 'uuid'],
      ['user_id', 'uuid'],
      ['event_id', 'uuid'],
      ['tickets', 'integer'],
      ['unit_price_paise', 'integer'],
      ['total_price_paise', 'bigint'],
      ['booked_at', 'timestamp with time zone'],
      ['status', 'text'],
    ]) {
      expect(columns.rows).toContainEqual(expect.objectContaining({ column_name, data_type, is_nullable: 'NO' }));
    }
    expect(columns.rows).toContainEqual(expect.objectContaining({
      column_name: 'id', column_default: 'gen_random_uuid()',
    }));
    expect(columns.rows).toContainEqual(expect.objectContaining({
      column_name: 'booked_at', column_default: 'CURRENT_TIMESTAMP', datetime_precision: 3,
    }));
    expect(columns.rows).toContainEqual(expect.objectContaining({
      column_name: 'status', column_default: "'confirmed'::text",
    }));

    const constraints = await client.query(
      `SELECT conname AS name, pg_get_constraintdef(oid) AS definition
       FROM pg_constraint WHERE conrelid = 'public.bookings'::regclass`,
    );
    expect(constraints.rows).toEqual(expect.arrayContaining([
      { name: 'bookings_pkey', definition: 'PRIMARY KEY (id)' },
      { name: 'bookings_user_id_fkey', definition: 'FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT' },
      { name: 'bookings_event_id_fkey', definition: 'FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE RESTRICT' },
      { name: 'bookings_tickets_check', definition: 'CHECK ((tickets > 0))' },
      { name: 'bookings_unit_price_paise_check', definition: 'CHECK ((unit_price_paise >= 0))' },
      {
        name: 'bookings_total_price_paise_check',
        definition: expect.stringMatching(/^CHECK \(\(total_price_paise >= (?:0|\(0\)::bigint)\)\)$/),
      },
      {
        name: 'bookings_status_check',
        definition: "CHECK ((status = ANY (ARRAY['confirmed'::text, 'cancelled'::text])))",
      },
    ]));

    const indexes = await client.query(
      `SELECT indexname, indexdef FROM pg_indexes
       WHERE schemaname = 'public' AND tablename = 'bookings'`,
    );
    expect(indexes.rows).toEqual(expect.arrayContaining([
      {
        indexname: 'bookings_user_booked_at_idx',
        indexdef: expect.stringMatching(/CREATE INDEX .+ \(user_id, booked_at DESC, id\)$/),
      },
      { indexname: 'bookings_event_id_idx', indexdef: expect.stringMatching(/CREATE INDEX .+ \(event_id\)$/) },
    ]));
    await client.query('ROLLBACK');
  } catch (error) {
    if (error instanceof Error && error.name === 'AssertionError') throw error;
    const code = (error as { code?: unknown } | null)?.code;
    const safeCode = typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? ` (${code})` : '';
    throw new Error(`The read-only bookings schema query failed${safeCode}.`);
  } finally {
    client?.release(true);
    await pool.end();
  }
}, 20_000);
