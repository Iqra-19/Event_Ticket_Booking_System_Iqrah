export function loadDatabaseUrl(env: NodeJS.ProcessEnv): string {
  return env.DATABASE_URL ?? '';
}
