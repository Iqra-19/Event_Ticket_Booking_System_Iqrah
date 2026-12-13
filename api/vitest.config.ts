import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.ts'],
      // The entry point only starts the HTTP listener, so it has nothing to measure.
      exclude: ['src/server.ts'],
    },
  },
});
