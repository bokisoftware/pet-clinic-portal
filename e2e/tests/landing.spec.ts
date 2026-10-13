import { expect, test } from '@playwright/test'
import { clinic } from '../fixtures/seed.js'

test.describe('landing page', () => {
  test('lists both clinics, links to their login, and shows the API as healthy', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('landing-page')).toBeVisible()
    const north = clinic('northPaws')
    const south = clinic('southTails')
    await expect(page.getByTestId(`clinic-link-${north.slug}`)).toContainText(north.name)
    await expect(page.getByTestId(`clinic-link-${south.slug}`)).toContainText(south.name)
    await expect(page.getByTestId('admin-login-link')).toBeVisible()
    await expect(page.getByTestId('api-health')).toContainText('API: ok')

    await page.getByTestId(`clinic-link-${north.slug}`).click()
    await expect(page).toHaveURL(`/c/${north.slug}/login`)
    await expect(page.getByTestId('login-clinic-name')).toHaveText(north.name)
  })

  test('the admin link opens the admin login', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('admin-login-link').click()
    await expect(page).toHaveURL('/admin/login')
    await expect(page.getByTestId('admin-login-page')).toBeVisible()
  })
})
