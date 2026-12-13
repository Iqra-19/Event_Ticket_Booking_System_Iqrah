// Command-line entry for `npm run migrate`: applies pending migrations to the database named by DATABASE_URL.
import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { createDatabasePool } from './database.ts';
import { runMigrations } from './migrate.ts';

const pool = createDatabasePool(process.env);
try {
  const { applied, adopted } = await runMigrations(pool, {
    directory: fileURLToPath(new URL('../migrations', import.meta.url)),
  });
  console.log(`Migrations applied: ${applied.length}. Recorded as already present: ${adopted.length}.`);
} catch (error) {
  // Only the message is printed, never the connection settings.
  console.error('Migration failed:', error instanceof Error ? error.message : 'unknown error');
  process.exitCode = 1;
} finally {
  await pool.end();
}
