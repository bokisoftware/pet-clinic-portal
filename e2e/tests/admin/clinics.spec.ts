import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, pet, user } from '../../fixtures/seed.js'

// Admin portal (step 14). Mutations target a clinic created here so parallel specs on seeded data are unaffected.
test.describe('admin clinics', () => {
  test('lists clinics, creates one, manages its staff, and deactivates it', async ({ page }) => {
    await loginViaUi(page, 'admin')
    await expect(page.getByTestId('clinics-page')).toBeVisible()
    await expect(
      page.locator(`[data-testid="clinic-item"][data-slug="${clinic('northPaws').slug}"]`),
    ).toBeVisible()
    await expect(
      page.locator(`[data-testid="clinic-item"][data-slug="${clinic('southTails').slug}"]`),
    ).toBeVisible()

    const slug = `east-wing-${Date.now()}`
    await page.getByTestId('create-clinic-button').click()
    await page.getByTestId('clinic-name-input').fill('East Wing Clinic')
    await page.getByTestId('clinic-slug-input').fill(slug)
    await page.getByTestId('clinic-timezone-input').fill('Europe/Vienna')
    await page.getByTestId('clinic-address-input').fill('1 East Road')
    await page.getByTestId('hours-sat-open-checkbox').check()
    await page.getByTestId('save-clinic-button').click()
    await expect(page.getByTestId('clinic-form-dialog')).toHaveCount(0)
    const row = page.locator(`[data-testid="clinic-item"][data-slug="${slug}"]`)
    await expect(row).toBeVisible()
    await expect(row.getByTestId('clinic-status')).toHaveText('active')

    await row.getByTestId('clinic-link').click()
    await expect(page.getByTestId('clinic-detail-page')).toBeVisible()
    await expect(page.getByTestId('clinic-name')).toHaveText('East Wing Clinic')
    await expect(page.getByTestId('clinic-hours')).toContainText('sat 09:00–13:00')
    await expect(page.getByTestId('staff-empty')).toBeVisible()

    // Edit the clinic.
    await page.getByTestId('edit-clinic-button').click()
    await page.getByTestId('clinic-address-input').fill('2 East Road')
    await page.getByTestId('save-clinic-button').click()
    await expect(page.getByTestId('clinic-address')).toHaveText('2 East Road')

    // Add a vet, edit them, deactivate them.
    await page.getByTestId('create-staff-button').click()
    await page.getByTestId('staff-name-input').fill('Dr East')
    await page.getByTestId('staff-email-input').fill(`dr.east.${Date.now()}@eastwing.local`)
    await page.getByTestId('staff-password-input').fill('Passw0rd!')
    await page.getByTestId('staff-specialties-input').fill('exotics, surgery')
    await page.getByTestId('save-staff-button').click()
    await expect(page.getByTestId('staff-form-dialog')).toHaveCount(0)
    const staffRow = page.getByTestId('staff-item').filter({ hasText: 'Dr East' })
    await expect(staffRow).toBeVisible()
    await expect(staffRow).toContainText('exotics')
    await staffRow.getByTestId('edit-staff-button').click()
    await page.getByTestId('staff-name-input').fill('Dr East-Wing')
    await page.getByTestId('save-staff-button').click()
    await expect(page.getByTestId('staff-item').filter({ hasText: 'Dr East-Wing' })).toBeVisible()
    await page
      .getByTestId('staff-item')
      .filter({ hasText: 'Dr East-Wing' })
      .getByTestId('deactivate-staff-button')
      .click()
    await page.getByTestId('confirm-button').click()
    await expect(page.getByTestId('staff-empty')).toBeVisible()

    // Deactivate the clinic: it stays listed for admins as inactive and leaves the public landing page.
    await page.getByTestId('deactivate-clinic-button').click()
    await page.getByTestId('confirm-button').click()
    await expect(page.getByTestId('clinic-status')).toHaveText('inactive')
    await expect(page.getByTestId('deactivate-clinic-button')).toHaveCount(0)
    await page.getByTestId('back-to-clinics-link').click()
    await expect(row.getByTestId('clinic-status')).toHaveText('inactive')
    await page.goto(`/c/${slug}/login`)
    await expect(page.getByTestId('clinic-inactive')).toBeVisible()
    await expect(page.getByTestId('login-button')).toBeDisabled()
  })

  test('shows a seeded clinic’s staff and patients', async ({ page }) => {
    await loginViaUi(page, 'admin')
    await page
      .locator(`[data-testid="clinic-item"][data-slug="${clinic('northPaws').slug}"]`)
      .getByTestId('clinic-link')
      .click()
    await expect(
      page.getByTestId('staff-item').filter({ hasText: user('benCarter').displayName }),
    ).toBeVisible()
    await expect(
      page
        .getByTestId('patients-table')
        .getByTestId('patient-item')
        .filter({ hasText: pet('luna').name }),
    ).toBeVisible()
    await expect(page.getByTestId('patients-table')).not.toContainText(pet('rocky').name)
  })

  test('a duplicate slug is reported on the field', async ({ page }) => {
    await loginViaUi(page, 'admin')
    await page.getByTestId('create-clinic-button').click()
    await page.getByTestId('clinic-name-input').fill('Dup')
    await page.getByTestId('clinic-slug-input').fill(clinic('northPaws').slug)
    await page.getByTestId('clinic-address-input').fill('x')
    await page.getByTestId('save-clinic-button').click()
    await expect(page.getByTestId('clinic-form-dialog')).toContainText('Already taken')
  })
})
