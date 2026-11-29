import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { credentials, homeUrl, loginUrl } from './seed.js';

export const NEW_ACCOUNT_PASSWORD = 'tall-otter-sails-42';

const storageStates = new Map<string, Awaited<ReturnType<BrowserContext['storageState']>>>();

export async function submitLogin(page: Page, email: string, password: string): Promise<void> {
  await page.getByTestId('email-input').waitFor();
  if (!(await page.getByTestId('password-input').isVisible()))
    await page.getByTestId('login-with-password').click();
  await page.getByTestId('email-input').fill(email);
  await page.getByTestId('password-input').fill(password);
  await page.getByTestId('login-button').click();
}

export async function loginViaUi(page: Page, userKey: string): Promise<void> {
  const c = credentials(userKey);
  await page.goto(loginUrl(userKey));
  await submitLogin(page, c.email, c.password);
  await expect(page).toHaveURL(homeUrl(userKey));
  await expect(page.getByTestId(`${c.role}-shell`)).toBeVisible();
}

export async function registerOwner(
  page: Page,
  clinicSlug: string,
  owner: { displayName: string; email: string },
): Promise<void> {
  await page.goto(`/portal/${clinicSlug}/register`);
  await page.getByTestId('display-name-input').fill(owner.displayName);
  await page.getByTestId('email-input').fill(owner.email);
  await page.getByTestId('phone-input').fill('+1 555 0100');
  await page.getByTestId('register-use-password').click();
  await page.getByTestId('password-input').fill(NEW_ACCOUNT_PASSWORD);
  await page.getByTestId('register-button').click();
  await expect(page).toHaveURL(`/portal/${clinicSlug}/home`);
  await expect(page.getByTestId('owner-shell')).toBeVisible();
}

export async function contextFor(browser: Browser, userKey: string): Promise<BrowserContext> {
  const saved = storageStates.get(userKey);
  if (saved) return browser.newContext({ storageState: saved });
  const context = await browser.newContext();
  const page = await context.newPage();
  await loginViaUi(page, userKey);
  storageStates.set(userKey, await context.storageState());
  await page.close();
  return context;
}
