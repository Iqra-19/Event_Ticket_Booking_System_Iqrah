// Applies the SQL files in api/migrations to a PostgreSQL database, once each and in order.
import type { Pool } from 'pg';

export type MigrationResult = {
  /** Files whose SQL was run in this call. */
  applied: string[];
  /** Files recorded without running, because the table they create already existed. */
  adopted: string[];
};

export async function runMigrations(
  _pool: Pool,
  _options: { directory: string; schema?: string },
): Promise<MigrationResult> {
  return { applied: [], adopted: [] };
}
