import { defineConfig, devices } from '@playwright/test'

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
  projects: [
    { name: 'smoke', testMatch: /auth\/login\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    {
      name: 'chromium',
      testIgnore: [/auth\/login\.spec\.ts/, /phone\//],
      dependencies: ['smoke'],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'phone',
      testMatch: /phone\/.*\.spec\.ts/,
      dependencies: ['smoke'],
      use: { ...devices['Pixel 7'] },
    },
  ],
})
