import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'dotenv';
import type { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { createDatabasePool } from '../src/database.ts';
import { runMigrations } from '../src/migrate.ts';

const migrationsDirectory = fileURLToPath(new URL('../migrations', import.meta.url));
let pool: Pool;
let schema: string;

beforeAll(() => {
  const { TEST_DATABASE_URL } = parse(readFileSync(new URL('../.env', import.meta.url)));
  pool = createDatabasePool({ NODE_ENV: 'test', TEST_DATABASE_URL });
});

afterAll(() => pool.end());

// Every test works in its own throwaway schema, so the shared test tables are never touched.
beforeEach(async () => {
  schema = `migrate_test_${Math.random().toString(36).slice(2, 10)}`;
  await pool.query(`CREATE SCHEMA ${schema}`);
});

afterEach(() => pool.query(`DROP SCHEMA ${schema} CASCADE`));

async function tableNames() {
  const { rows } = await pool.query<{ table_name: string }>(
    'SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name', [schema],
  );
  return rows.map((row) => row.table_name);
}

async function recordedMigrations() {
  const { rows } = await pool.query<{ name: string }>(`SELECT name FROM ${schema}.schema_migrations ORDER BY name`);
  return rows.map((row) => row.name);
}

function writeMigrations(files: Record<string, string>) {
  const directory = mkdtempSync(join(tmpdir(), 'migrations-'));
  mkdirSync(directory, { recursive: true });
  for (const [name, sql] of Object.entries(files)) writeFileSync(join(directory, name), sql);
  return directory;
}

test('Submission T002 applies every migration in order to an empty schema and records each one', async () => {
  const result = await runMigrations(pool, { directory: migrationsDirectory, schema });

  expect(result.applied).toEqual(['001_create_users.sql', '002_create_events.sql', '003_create_bookings.sql']);
  expect(result.adopted).toEqual([]);
  expect(await tableNames()).toEqual(['bookings', 'events', 'schema_migrations', 'users']);
  expect(await recordedMigrations()).toEqual(result.applied);
});

test('Submission T002 applies nothing on a second run', async () => {
  await runMigrations(pool, { directory: migrationsDirectory, schema });
  const second = await runMigrations(pool, { directory: migrationsDirectory, schema });

  expect(second).toEqual({ applied: [], adopted: [] });
  expect(await recordedMigrations()).toHaveLength(3);
});

test('Submission T002 keeps earlier migrations when a later file fails and rolls the failed file back', async () => {
  const directory = writeMigrations({
    '001_first.sql': 'CREATE TABLE first_table (id integer PRIMARY KEY);',
    '002_broken.sql': 'CREATE TABLE half_done (id integer); SELECT * FROM missing_table;',
    '003_never.sql': 'CREATE TABLE never_table (id integer);',
  });

  await expect(runMigrations(pool, { directory, schema })).rejects.toThrow();

  expect(await recordedMigrations()).toEqual(['001_first.sql']);
  expect(await tableNames()).toEqual(['first_table', 'schema_migrations']);
});

test('Submission T002 records a migration without running it when its table already exists', async () => {
  // Simulates a database that was set up by hand before the runner existed.
  const usersSql = readFileSync(join(migrationsDirectory, '001_create_users.sql'), 'utf8');
  const client = await pool.connect();
  try {
    // SET LOCAL lasts for this transaction only, so it cannot leak into shared pooled connections.
    await client.query('BEGIN');
    await client.query(`SET LOCAL search_path TO ${schema}`);
    await client.query(usersSql);
    await client.query('COMMIT');
  } finally {
    client.release();
  }

  const result = await runMigrations(pool, { directory: migrationsDirectory, schema });

  expect(result.adopted).toEqual(['001_create_users.sql']);
  expect(result.applied).toEqual(['002_create_events.sql', '003_create_bookings.sql']);
  expect(await recordedMigrations()).toHaveLength(3);
});

test('Submission T002 leaves the search path of other connections untouched', async () => {
  await runMigrations(pool, { directory: migrationsDirectory, schema });

  // Hosted PostgreSQL poolers share server connections between clients, so a session-level SET would show up here.
  const seen = await Promise.all(Array.from({ length: 12 }, async () => {
    const client = await pool.connect();
    try {
      await new Promise((resolve) => setTimeout(resolve, 150));
      return (await client.query<{ search_path: string }>('SHOW search_path')).rows[0].search_path;
    } finally {
      client.release();
    }
  }));
  expect(seen.filter((path) => path.includes(schema))).toEqual([]);
});
