import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { credentials, homeUrl, loginUrl } from './seed.js'

// Login helpers (section 14). Sessions are restored from the refresh cookie, so storage state per
// account is enough to reuse a login across tests in the same worker.

const storageStates = new Map<string, Awaited<ReturnType<BrowserContext['storageState']>>>()

/** Logs in through the UI and asserts the landing route for that account. */
export async function loginViaUi(page: Page, userKey: string): Promise<void> {
  const c = credentials(userKey)
  await page.goto(loginUrl(userKey))
  await page.getByTestId('email-input').fill(c.email)
  await page.getByTestId('password-input').fill(c.password)
  await page.getByTestId('login-button').click()
  await expect(page).toHaveURL(homeUrl(userKey))
  await expect(page.getByTestId(`${c.role}-shell`)).toBeVisible()
}

/** A browser context already logged in as the given seeded account (logs in once per worker). */
export async function contextFor(browser: Browser, userKey: string): Promise<BrowserContext> {
  const saved = storageStates.get(userKey)
  if (saved) return browser.newContext({ storageState: saved })
  const context = await browser.newContext()
  const page = await context.newPage()
  await loginViaUi(page, userKey)
  storageStates.set(userKey, await context.storageState())
  await page.close()
  return context
}
