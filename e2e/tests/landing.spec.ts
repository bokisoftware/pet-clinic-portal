import { expect, test } from '@playwright/test'

test.describe('landing page', () => {
  test('renders and shows the API as healthy', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('landing-page')).toBeVisible()
    await expect(page.getByTestId('api-health')).toContainText('API: ok')
    await expect(page.getByTestId('api-health')).toContainText('Database: ok')
  })
})
