import { defineConfig } from 'vitest/config'

// Integration tests: real Postgres (pet_portal_test), real repositories, fake provider.
export default defineConfig({
  test: {
    include: ['test/integration/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['test/helpers/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
})
