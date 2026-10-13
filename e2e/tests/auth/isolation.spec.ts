import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, homeUrl, loginUrl } from '../../fixtures/seed.js'

// Sam Rivers has one account per clinic (rows 7 and 9 of section 16.3). A north-paws session must
// never reach south-tails pages, and the other way round.
test.describe('clinic isolation', () => {
  test('Sam at north-paws is logged out when opening a south-tails page', async ({ page }) => {
    await loginViaUi(page, 'samRiversNorth')
    await expect(page.getByTestId('owner-shell')).toContainText(clinic('northPaws').name)

    await page.goto(`/c/${clinic('southTails').slug}/owner/pets`)
    await expect(page).toHaveURL(loginUrl('samRiversSouth'))
    await expect(page.getByTestId('login-page')).toBeVisible()

    // Going back to north-paws now requires a fresh login.
    await page.goto(homeUrl('samRiversNorth'))
    await expect(page).toHaveURL(loginUrl('samRiversNorth'))
  })

  test('Sam at south-tails sees the south-tails clinic only', async ({ page }) => {
    await loginViaUi(page, 'samRiversSouth')
    await expect(page.getByTestId('owner-shell')).toContainText(clinic('southTails').name)
    await expect(page.getByTestId('owner-shell')).not.toContainText(clinic('northPaws').name)
  })

  test('an owner opening the vet portal is sent to the owner home', async ({ page }) => {
    await loginViaUi(page, 'miaWalker')
    await page.goto(`/c/${clinic('northPaws').slug}/vet/schedule`)
    await expect(page).toHaveURL(homeUrl('miaWalker'))
  })

  test('a vet opening the admin portal is sent to the vet home', async ({ page }) => {
    await loginViaUi(page, 'weiChen')
    await page.goto('/admin/clinics')
    await expect(page).toHaveURL(homeUrl('weiChen'))
  })

  test('registering at a clinic lands on that clinic’s owner portal', async ({ page }) => {
    const south = clinic('southTails')
    const email = `e2e.${Date.now()}@example.com`
    await page.goto(`/c/${south.slug}/register`)
    await page.getByTestId('display-name-input').fill('E2E Owner')
    await page.getByTestId('email-input').fill(email)
    await page.getByTestId('phone-input').fill('+1 555 0100')
    await page.getByTestId('password-input').fill('Passw0rd!')
    await page.getByTestId('register-button').click()
    await expect(page).toHaveURL(`/c/${south.slug}/owner/pets`)
    await expect(page.getByTestId('owner-shell')).toContainText(south.name)
  })
})
