import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'shared/tests/**/*.test.ts',
      'api/tests/**/*.test.ts',
      'web/tests/**/*.test.ts',
      'scripts/*.test.ts',
    ],
  },
});
