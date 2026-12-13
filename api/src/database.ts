// Creates the PostgreSQL connection pool used by every route.

import { Pool } from 'pg';
import { loadDatabaseUrl } from './database-config.ts';

/** Returns a pool for the environment's database. The 10 second timeout fails fast when the database is unreachable. */
export function createDatabasePool(env: NodeJS.ProcessEnv): Pool {
  return new Pool({
    connectionString: loadDatabaseUrl(env),
    connectionTimeoutMillis: 10_000,
  });
}
