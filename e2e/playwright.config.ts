import { defineConfig, devices } from '@playwright/test'

// Runs inside the e2e container against the production images (section 14).
// BASE_URL, API_URL and SEED_MANIFEST are set by docker-compose.test.yml.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: 'report/html', open: 'never' }]],
  outputDir: 'report/test-results',
  use: {
    baseURL: process.env['BASE_URL'] ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // The login smoke (section 16.5 badge counts) runs first and alone, before any spec creates notifications.
  projects: [
    { name: 'smoke', testMatch: /auth\/login\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    {
      name: 'chromium',
      testIgnore: /auth\/login\.spec\.ts/,
      dependencies: ['smoke'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
