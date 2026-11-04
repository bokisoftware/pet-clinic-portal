import { defineConfig, devices, type Project } from '@playwright/test';

const platform = process.env['E2E_STACK'] === 'platform';
const report = platform ? 'report/platform' : 'report';

const desktop = devices['Desktop Chrome'];
const phone = devices['Pixel 7'];
const visualBase = { locale: 'en-GB', timezoneId: 'UTC', colorScheme: 'light' as const };

const fastStack: Project[] = [
  { name: 'smoke', testMatch: /auth\/login\.spec\.ts/, use: { ...desktop } },
  {
    name: 'chromium',
    testIgnore: [/auth\/login\.spec\.ts/, /phone\//, /platform\//, /a11y\//, /visual\//, /layout\//],
    dependencies: ['smoke'],
    use: { ...desktop },
  },
  { name: 'phone', testMatch: /phone\/.*\.spec\.ts/, dependencies: ['smoke'], use: { ...phone } },
  { name: 'a11y', testMatch: /a11y\/.*\.spec\.ts/, dependencies: ['smoke'], use: { ...desktop } },
  { name: 'a11y-phone', testMatch: /a11y\/.*\.spec\.ts/, dependencies: ['smoke'], use: { ...phone } },
  {
    name: 'layout',
    testMatch: /layout\/.*\.spec\.ts/,
    testIgnore: /layout\/phone\.spec\.ts/,
    dependencies: ['smoke'],
    use: { ...desktop },
  },
  {
    name: 'layout-wide',
    testMatch: /layout\/.*\.spec\.ts/,
    testIgnore: /layout\/phone\.spec\.ts/,
    dependencies: ['smoke'],
    use: { ...desktop },
  },
  { name: 'layout-phone', testMatch: /layout\/.*\.spec\.ts/, dependencies: ['smoke'], use: { ...phone } },
  {
    name: 'layout-phone-wide',
    testMatch: /layout\/.*\.spec\.ts/,
    dependencies: ['smoke'],
    use: { ...phone },
  },
  {
    name: 'visual',
    testMatch: /visual\/.*\.spec\.ts/,
    dependencies: ['smoke'],
    use: { ...desktop, ...visualBase, viewport: { width: 1440, height: 900 } },
  },
  {
    name: 'visual-phone',
    testMatch: /visual\/.*\.spec\.ts/,
    dependencies: ['smoke'],
    use: { ...phone, ...visualBase, viewport: { width: 390, height: 844 } },
  },
];

const platformStack: Project[] = [
  { name: 'platform', testMatch: /platform\/.*\.spec\.ts/, use: { ...desktop } },
];

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  timeout: platform ? 120_000 : 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, threshold: 0.2, animations: 'disabled', caret: 'hide' },
  },
  snapshotPathTemplate: '{testDir}/visual/__screenshots__/{projectName}/{arg}{ext}',
  reporter: [['list'], ['html', { outputFolder: `${report}/html`, open: 'never' }]],
  outputDir: `${report}/test-results`,
  use: {
    baseURL: process.env['BASE_URL'] ?? 'http://localhost:7400',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: platform ? platformStack : fastStack,
});
