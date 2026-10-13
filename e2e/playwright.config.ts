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
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
