import { defineConfig } from 'vitest/config';

// Run through `npm run test:rules`, which starts the Firestore emulator first.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.ts'],
  },
});
