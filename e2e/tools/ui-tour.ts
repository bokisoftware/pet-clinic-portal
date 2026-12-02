import { chromium, type Page } from '@playwright/test';

type Shot = { name: string; widths: number[] };

const baseUrl = process.env['BASE_URL'] ?? 'http://localhost:7401';
const outDir = process.argv[2] ?? 'report/tour';
const withAi = process.env['TOUR_AI'] === '1';
const password = 'Passw0rd!';
const widths = [1440, 390];
const problems: string[] = [];
const taken: Shot[] = [];

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

page.on('console', (message) => {
  if (message.type() === 'error' || message.type() === 'warning')
    problems.push(`${message.type()} ${page.url()}: ${message.text().slice(0, 200)}`);
});
page.on('pageerror', (error) => problems.push(`page error ${page.url()}: ${error.message}`));
page.on('response', (response) => {
  if (response.status() >= 400)
    problems.push(`HTTP ${response.status()} ${response.request().method()} ${response.url()}`);
});

async function shoot(target: Page, name: string): Promise<void> {
  await target.waitForLoadState('networkidle').catch(() => undefined);
  for (const width of widths) {
    await target.setViewportSize({ width, height: width > 600 ? 900 : 844 });
    await target
      .getByTestId('loading-state')
      .first()
      .waitFor({ state: 'detached', timeout: 15_000 })
      .catch(() => undefined);
    await target.screenshot({ path: `${outDir}/${name}-${width}.png`, fullPage: true });
  }
  await target.setViewportSize({ width: 1440, height: 900 });
  taken.push({ name, widths });
}

async function logIn(path: string, email: string): Promise<void> {
  await context.clearCookies();
  await page.goto(baseUrl + path);
  await page.getByTestId('email-input').waitFor();
  if (!(await page.getByTestId('password-input').isVisible()))
    await page.getByTestId('login-with-password').click();
  await page.getByTestId('email-input').fill(email);
  await page.getByTestId('password-input').fill(password);
  await page.getByTestId('login-button').click();
  await page.waitForURL((url) => !url.toString().endsWith(path));
}

async function logOut(): Promise<void> {
  await page.getByTestId('logout-button').click();
  await page.waitForURL(
    (url) =>
      !url.pathname.includes('/clinic/') &&
      !url.pathname.endsWith('/home') &&
      !url.pathname.startsWith('/admin/c'),
  );
}

async function step(name: string, action: () => Promise<void>): Promise<void> {
  try {
    await action();
  } catch (error) {
    problems.push(
      `step "${name}" failed: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`,
    );
  }
}

await step('sign-in pages', async () => {
  await context.clearCookies();
  await page.goto(baseUrl + '/');
  await shoot(page, 'staff-login');
  await page.goto(baseUrl + '/portal/north-paws');
  await shoot(page, 'owner-login');
  await page.goto(baseUrl + '/admin/login');
  await shoot(page, 'admin-login');
  await page.goto(baseUrl + '/signup');
  await shoot(page, 'signup');
});

await step('owner portal', async () => {
  await logIn('/portal/north-paws', 'mia.walker@test.com');
  await page.goto(baseUrl + '/portal/north-paws/home');
  await shoot(page, 'owner-home');
  await page.goto(baseUrl + '/portal/north-paws/pets');
  await shoot(page, 'owner-pets');
  await page.getByTestId('pet-link').first().click();
  await page.getByTestId('pet-detail-name').waitFor();
  await shoot(page, 'owner-pet');
  for (const tab of ['records', 'appointments', 'invoices']) {
    await page.goto(`${page.url().split('?')[0]}?tab=${tab}`);
    await shoot(page, `owner-pet-${tab}`);
  }
  await page.goto(baseUrl + '/portal/north-paws/invoices');
  await shoot(page, 'owner-invoices');
  await page.goto(baseUrl + '/portal/north-paws/account');
  await shoot(page, 'owner-account');
  await page.goto(baseUrl + '/portal/north-paws/appointments');
  await shoot(page, 'owner-appointments');
  await page.goto(baseUrl + '/portal/north-paws/appointments/new');
  await shoot(page, 'owner-book');
  await page.goto(baseUrl + '/portal/north-paws/assistant');
  await shoot(page, 'owner-assistant');
  if (withAi) {
    await page
      .getByTestId('assistant-question-input')
      .fill('Max keeps scratching his left ear. What should I do?');
    await page.getByTestId('assistant-send-button').click();
    await page.getByTestId('assistant-answer').first().waitFor({ timeout: 90_000 });
    await shoot(page, 'owner-assistant-answer');
  }
  await logOut();
});

await step('vet portal', async () => {
  await logIn('/', 'ann.james@test.com');
  await page.goto(baseUrl + '/clinic/today');
  await shoot(page, 'vet-today');
  await page.goto(baseUrl + '/clinic/schedule?view=day&scope=clinic');
  await shoot(page, 'vet-schedule-day');
  await page.getByTestId('view-week-button').click();
  await shoot(page, 'vet-schedule-week');
  for (let week = 0; week < 3 && (await page.getByTestId('appointment-link').count()) === 0; week++) {
    await page.getByTestId('next-button').click();
    await page.waitForLoadState('networkidle');
  }
  await page.getByTestId('appointment-link').first().click();
  if (withAi) await page.getByTestId('brief-synopsis-line').first().waitFor({ timeout: 90_000 });
  await shoot(page, 'vet-appointment');
  await page.goto(baseUrl + '/clinic/patients');
  await shoot(page, 'vet-patients');
  await page.getByTestId('patient-link').first().click();
  if (withAi) await page.getByTestId('brief-synopsis-line').first().waitFor({ timeout: 90_000 });
  await shoot(page, 'vet-patient');
  for (const tab of ['records', 'appointments', 'invoices']) {
    await page.goto(`${page.url().split('?')[0]}?tab=${tab}`);
    await shoot(page, `vet-patient-${tab}`);
  }
  await page.goto(baseUrl + '/clinic/billing');
  await shoot(page, 'vet-billing');
  await page.goto(baseUrl + '/clinic/settings');
  await shoot(page, 'vet-settings');
  await logOut();
});

await step('admin portal', async () => {
  await logIn('/admin/login', 'admin@test.com');
  await page.goto(baseUrl + '/admin/clinics');
  await shoot(page, 'admin-clinics');
  await page.getByTestId('clinic-link').first().click();
  await page.waitForURL(/\/admin\/clinics\/./);
  await shoot(page, 'admin-clinic');
  for (const tab of ['team', 'patients', 'settings']) {
    await page.goto(`${page.url().split('?')[0]}?tab=${tab}`);
    await shoot(page, `admin-clinic-${tab}`);
  }
  await page.goto(baseUrl + '/admin/knowledge');
  await shoot(page, 'admin-knowledge');
  await page.goto(baseUrl + '/admin/analytics');
  await shoot(page, 'admin-analytics');
  if (withAi) {
    await page.getByTestId('analytics-suggestion').first().click();
    await page.getByTestId('analytics-answer').first().waitFor({ timeout: 90_000 });
    await shoot(page, 'admin-analytics-answer');
  }
  await logOut();
});

await browser.close();
process.stdout.write(`${taken.length} pages, ${taken.length * widths.length} screenshots in ${outDir}\n`);
if (problems.length > 0) {
  process.stdout.write(`${problems.join('\n')}\n`);
  process.exit(1);
}
process.stdout.write('no console errors, page errors or failed requests\n');
