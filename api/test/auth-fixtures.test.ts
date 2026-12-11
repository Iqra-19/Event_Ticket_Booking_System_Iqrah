import { expect, test } from 'vitest';
import { createAuthFixtures } from './support/auth-fixtures.ts';

test.each([undefined, '', '   '])('T001 rejects a missing or blank test database URL (%s)', (url) => {
  expect(() => createAuthFixtures(url)).toThrow('TEST_DATABASE_URL is required');
});
