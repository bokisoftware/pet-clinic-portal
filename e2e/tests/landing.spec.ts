import { expect, test } from '@playwright/test'
import { clinic, credentials, homeUrl } from '../fixtures/seed.js'

test.describe('welcome and login', () => {
  test('the welcome page offers only Login; no clinic names, no admin link, no health', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('landing-page')).toContainText('Welcome to Pet Portal')
    await expect(page.getByTestId('landing-page')).not.toContainText(clinic('northPaws').name)
    await expect(page.getByTestId('landing-page')).not.toContainText(/admin|API|Database/i)
    await page.getByTestId('login-link').click()
    await expect(page).toHaveURL('/login')
  })

  test('login with a clinic code', async ({ page }) => {
    const c = credentials('miaWalker')
    await page.goto('/login')
    await expect(page.getByTestId('login-button')).toBeDisabled()
    await page.getByTestId('clinic-code-input').fill(c.clinicSlug!)
    await expect(page.getByTestId('login-clinic-name')).toHaveText(clinic('northPaws').name)
    await page.getByTestId('email-input').fill(c.email)
    await page.getByTestId('password-input').fill(c.password)
    await page.getByTestId('login-button').click()
    await expect(page).toHaveURL(homeUrl('miaWalker'))
  })

  test('an unknown clinic code is reported and blocks login', async ({ page }) => {
    await page.goto('/login')
    await page.getByTestId('clinic-code-input').fill('nope-clinic')
    await expect(page.getByTestId('login-clinic-name')).toHaveText('No clinic with this code')
    await expect(page.getByTestId('login-button')).toBeDisabled()
  })
})
