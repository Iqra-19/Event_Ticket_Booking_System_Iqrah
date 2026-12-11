export function loadDatabaseUrl(env: NodeJS.ProcessEnv): string {
  const key = env.NODE_ENV === 'test' ? 'TEST_DATABASE_URL' : 'DATABASE_URL';
  const url = env[key]?.trim();
  if (!url) {
    throw new Error(key + ' is required');
  }
  return url;
}
