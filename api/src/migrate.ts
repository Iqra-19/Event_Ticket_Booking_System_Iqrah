// Applies the SQL files in api/migrations to a PostgreSQL database, once each and in order.
// Applied files are listed in a schema_migrations table, so running it again is safe.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Pool } from 'pg';

export type MigrationResult = {
  /** Files whose SQL was run in this call. */
  applied: string[];
  /** Files recorded without running, because the table they create already existed. */
  adopted: string[];
};

// The first table a migration creates, used to recognise databases that were set up by hand before this runner.
const createdTable = /CREATE TABLE\s+(?:IF NOT EXISTS\s+)?"?([a-z_][a-z0-9_]*)"?/i;

/**
 * Runs pending migrations in file name order. Each file runs in its own transaction together with the row that
 * records it, so a failing file leaves no partial changes and earlier files stay recorded.
 *
 * A migration whose table already exists is recorded without running. That lets the runner take over a database
 * that was prepared manually, without failing on "table already exists" or touching its data.
 *
 * `schema` selects a PostgreSQL schema to work in. It exists so tests can run in a throwaway schema.
 */
export async function runMigrations(
  pool: Pool,
  { directory, schema }: { directory: string; schema?: string },
): Promise<MigrationResult> {
  if (schema !== undefined && !/^[a-z_][a-z0-9_]*$/.test(schema)) throw new Error('Invalid schema name.');
  const names = readdirSync(directory).filter((name) => name.endsWith('.sql')).sort();
  const result: MigrationResult = { applied: [], adopted: [] };

  const client = await pool.connect();
  // The schema name is validated above, so it is safe to place in the statement. SET LOCAL lasts only for the
  // current transaction. A session-level SET would persist on the server connection, and hosted poolers hand that
  // connection to other clients, silently changing where their queries run.
  const selectSchema = () => (schema ? client.query(`SET LOCAL search_path TO ${schema}`) : undefined);

  try {
    await client.query('BEGIN');
    await selectSchema();
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name text PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`,
    );
    const { rows } = await client.query<{ name: string }>('SELECT name FROM schema_migrations');
    await client.query('COMMIT');
    const recorded = new Set(rows.map((row) => row.name));

    for (const name of names.filter((candidate) => !recorded.has(candidate))) {
      const sql = readFileSync(join(directory, name), 'utf8');
      const table = createdTable.exec(sql)?.[1];

      await client.query('BEGIN');
      try {
        await selectSchema();
        const alreadyThere = table
          ? (await client.query<{ found: boolean }>('SELECT to_regclass($1) IS NOT NULL AS found', [table])).rows[0].found
          : false;
        if (!alreadyThere) await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
        await client.query('COMMIT');
        (alreadyThere ? result.adopted : result.applied).push(name);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
    return result;
  } catch (error) {
    // The first transaction can fail before the loop starts. Rolling back an idle connection is harmless.
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
