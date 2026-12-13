// Chooses which database connection string to use for the current environment.

/**
 * Tests use TEST_DATABASE_URL and everything else uses DATABASE_URL, so a test run can never touch the
 * development or production database. A missing value is an error instead of a silent fallback.
 */
export function loadDatabaseUrl(env: NodeJS.ProcessEnv): string {
  const key = env.NODE_ENV === 'test' ? 'TEST_DATABASE_URL' : 'DATABASE_URL';
  const url = env[key]?.trim();
  if (!url) {
    throw new Error(key + ' is required');
  }
  return url;
}
