import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Na etapie 0 testy logiki jeszcze nie istnieją — nie blokuj `npm test`.
    passWithNoTests: true,
  },
});
