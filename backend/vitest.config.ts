import { defineConfig } from 'vitest/config'

// Unit tests: next to the subject under src/. No database.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    clearMocks: true,
  },
})
