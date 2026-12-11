import { Pool } from 'pg';
import { loadDatabaseUrl } from './database-config.ts';

export function createDatabasePool(env: NodeJS.ProcessEnv): Pool {
  return new Pool({
    connectionString: loadDatabaseUrl(env),
    connectionTimeoutMillis: 10_000,
  });
}
