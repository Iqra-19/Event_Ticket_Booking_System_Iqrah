import { expect, test } from 'vitest';
import { loadDatabaseUrl } from '../src/database-config.ts';

test.each([undefined, '   '])('requires TEST_DATABASE_URL when it is %s', (testUrl) => {
  expect(() => loadDatabaseUrl({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://development.invalid/app',
    TEST_DATABASE_URL: testUrl,
  })).toThrow('TEST_DATABASE_URL is required');
});
