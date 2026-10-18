import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { credentials, loginUrl, user, userKeys } from '../../fixtures/seed.js'

// Every seeded credential (section 16.3) logs in, lands on its portal, shows the right badge, logs out.
test.describe('seeded credentials', () => {
  for (const key of userKeys()) {
    test(`${key} logs in and lands on the ${user(key).role} portal`, async ({ page }) => {
      const c = credentials(key)
      await loginViaUi(page, key)
      await expect(page.getByTestId('shell-user-name')).toHaveText(user(key).displayName)

      // Unread badge per section 16.3: hidden at 0, otherwise the count.
      const expected = user(key).expectedUnread
      await expect(page.getByTestId('notification-bell')).toBeVisible()
      if (expected === 0) await expect(page.getByTestId('notification-badge')).toBeHidden()
      else await expect(page.getByTestId('notification-badge')).toHaveText(String(expected))

      await page.getByTestId('logout-button').click()
      await expect(page).toHaveURL(loginUrl(key))
      const pageId =
        c.role === 'admin' ? 'admin-login-page' : c.role === 'vet' ? 'clinic-login-page' : 'login-page'
      await expect(page.getByTestId(pageId)).toBeVisible()
    })
  }

  test('a wrong password shows an error and stays on the login page', async ({ page }) => {
    const c = credentials('miaWalker')
    await page.goto(loginUrl('miaWalker'))
    await page.getByTestId('email-input').fill(c.email)
    await page.getByTestId('password-input').fill('definitely-wrong')
    await page.getByTestId('login-button').click()
    await expect(page.getByTestId('login-error')).toContainText('Invalid credentials')
    await expect(page).toHaveURL(loginUrl('miaWalker'))
  })

  test('a session survives a reload through the refresh cookie', async ({ page }) => {
    await loginViaUi(page, 'anaNovak')
    await page.reload()
    await expect(page.getByTestId('vet-shell')).toBeVisible()
  })
})
