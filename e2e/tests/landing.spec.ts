import { expect, test } from '@playwright/test'
import { clinic, credentials, homeUrl } from '../fixtures/seed.js'

// ADR 0009: `/` is the clinic login; owners come through /portal/<clinicname>. Nothing lists clinics or admin.
test.describe('entry points', () => {
  test('the clinic login at / names no clinic and shows no admin link; a vet logs in with email only', async ({
    page,
  }) => {
    await page.goto('/')
    const root = page.getByTestId('clinic-login-page')
    await expect(root).toContainText('Welcome to Pet Portal')
    await expect(root).not.toContainText(clinic('northPaws').name)
    await expect(root).not.toContainText(/admin|API|Database/i)
    const c = credentials('weiChen')
    await page.getByTestId('email-input').fill(c.email)
    await page.getByTestId('password-input').fill(c.password)
    await page.getByTestId('login-button').click()
    await expect(page).toHaveURL(homeUrl('weiChen'))
    await expect(page.getByTestId('vet-shell')).toContainText(clinic('southTails').name)
  })

  test('an owner cannot log in at the clinic login', async ({ page }) => {
    const c = credentials('miaWalker')
    await page.goto('/')
    await page.getByTestId('email-input').fill(c.email)
    await page.getByTestId('password-input').fill(c.password)
    await page.getByTestId('login-button').click()
    await expect(page.getByTestId('login-error')).toBeVisible()
  })

  test('the owner portal shows the clinic name; an unknown portal name is an error; vets cannot log in there', async ({
    page,
  }) => {
    await page.goto(`/portal/${clinic('northPaws').slug}`)
    await expect(page.getByTestId('login-clinic-name')).toHaveText(clinic('northPaws').name)
    const vet = credentials('anaNovak')
    await page.getByTestId('email-input').fill(vet.email)
    await page.getByTestId('password-input').fill(vet.password)
    await page.getByTestId('login-button').click()
    await expect(page.getByTestId('login-error')).toBeVisible()
    await page.goto('/portal/nope-clinic')
    await expect(page.getByTestId('error-state')).toBeVisible()
  })
})
