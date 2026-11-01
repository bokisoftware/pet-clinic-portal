import { expect, test, type Page } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, pet, user } from '../../fixtures/seed.js'

function clinicRow(page: Page, slug: string) {
  return page.getByTestId('clinic-item').filter({ has: page.locator(`[data-slug="${slug}"]`) })
}

async function findClinic(page: Page, slug: string) {
  await page.getByTestId('clinics-table-search').fill(slug)
  return clinicRow(page, slug)
}

async function openClinic(page: Page, slug: string) {
  await findClinic(page, slug)
  await clinicRow(page, slug).getByTestId('clinic-link').click()
  await expect(page.getByTestId('clinic-detail-page')).toBeVisible()
}

test.describe('admin clinics', () => {
  test('lists clinics, creates one, manages its settings and team, and deactivates it', async ({ page }) => {
    await loginViaUi(page, 'admin')
    await expect(page.getByTestId('clinics-page')).toBeVisible()
    await expect(await findClinic(page, clinic('northPaws').slug)).toBeVisible()
    await expect(await findClinic(page, clinic('southTails').slug)).toBeVisible()
    await page.getByTestId('clinics-table-search').fill('')

    const slug = `east-wing-${Date.now()}`
    await page.getByTestId('create-clinic-button').click()
    await page.getByTestId('clinic-name-input').fill('East Wing Clinic')
    await page.getByTestId('clinic-slug-input').fill(slug)
    await page.getByTestId('clinic-timezone-input').fill('Europe/Vienna')
    await page.getByTestId('clinic-address-input').fill('1 East Road')
    await page.getByTestId('hours-sat-open-checkbox').check()
    await page.getByTestId('save-clinic-button').click()
    await expect(page.getByTestId('clinic-form-dialog')).toHaveCount(0)

    await expect(page.getByTestId('clinic-detail-page')).toBeVisible()
    await expect(page.getByTestId('clinic-name')).toHaveText('East Wing Clinic')
    await expect(page.getByTestId('clinic-status')).toHaveText('active')
    await expect(page.getByTestId('hours-sat')).toContainText('09:00–13:00')

    await page.getByTestId('tab-settings').click()
    await page.getByTestId('clinic-address-input').fill('2 East Road')
    await page.getByTestId('hours-sun-open-switch').click()
    await page.getByTestId('save-bar-save').click()
    await expect(page.getByTestId('save-bar')).toHaveCount(0)
    await expect(page.getByTestId('clinic-address')).toHaveText('2 East Road')
    await page.getByTestId('tab-overview').click()
    await expect(page.getByTestId('hours-sun')).not.toContainText('Closed')

    await page.getByTestId('tab-team').click()
    await expect(page.getByTestId('team-table-empty')).toBeVisible()
    await page.getByTestId('create-staff-button').click()
    await page.getByTestId('staff-name-input').fill('Dr East')
    await page.getByTestId('staff-email-input').fill(`dr.east.${Date.now()}@test.com`)
    await page.getByTestId('staff-password-input').fill('Passw0rd!')
    await page.getByTestId('staff-specialties-input').fill('exotics, surgery')
    await page.getByTestId('staff-manager-switch').click()
    await page.getByTestId('save-staff-button').click()
    await expect(page.getByTestId('staff-form-dialog')).toHaveCount(0)
    const eastRow = page.getByTestId('staff-item').filter({ hasText: 'Dr East' })
    await expect(eastRow).toContainText('exotics')
    await expect(eastRow.getByTestId('staff-role')).toHaveText('Manager')

    await page.getByTestId('create-staff-button').click()
    await page.getByTestId('staff-name-input').fill('Dr West')
    await page.getByTestId('staff-email-input').fill(`dr.west.${Date.now()}@test.com`)
    await page.getByTestId('staff-password-input').fill('Passw0rd!')
    await page.getByTestId('save-staff-button').click()
    const westRow = page.getByTestId('staff-item').filter({ hasText: 'Dr West' })
    await expect(westRow.getByTestId('staff-role')).toHaveText('Vet')

    await westRow.getByTestId('staff-actions-button').click()
    await page.getByTestId('edit-staff-button').click()
    await page.getByTestId('staff-name-input').fill('Dr West-Wing')
    await page.getByTestId('save-staff-button').click()
    const renamed = page.getByTestId('staff-item').filter({ hasText: 'Dr West-Wing' })
    await expect(renamed).toBeVisible()

    await renamed.getByTestId('staff-actions-button').click()
    await page.getByTestId('toggle-manager-button').click()
    await page.getByTestId('confirm-button').click()
    await expect(renamed.getByTestId('staff-role')).toHaveText('Manager')

    await eastRow.getByTestId('staff-actions-button').click()
    await page.getByTestId('toggle-manager-button').click()
    await page.getByTestId('confirm-button').click()
    await expect(eastRow.getByTestId('staff-role')).toHaveText('Vet')

    await renamed.getByTestId('staff-actions-button').click()
    await page.getByTestId('toggle-manager-button').click()
    await page.getByTestId('confirm-button').click()
    await expect(page.getByTestId('confirm-error')).toContainText('at least one manager')
    await page.getByTestId('cancel-button').click()

    await eastRow.getByTestId('staff-actions-button').click()
    await page.getByTestId('deactivate-staff-button').click()
    await page.getByTestId('confirm-button').click()
    await expect(eastRow.getByTestId('staff-status')).toHaveText('inactive')
    await expect(eastRow.getByTestId('staff-actions-button')).toHaveCount(0)

    await page.getByTestId('clinic-actions-button').click()
    await page.getByTestId('deactivate-clinic-button').click()
    await page.getByTestId('confirm-button').click()
    await expect(page.getByTestId('clinic-status')).toHaveText('inactive')
    await expect(page.getByTestId('clinic-actions-button')).toHaveCount(0)
    await expect(page.getByTestId('create-staff-button')).toBeDisabled()

    await page.getByTestId('back-to-clinics-link').click()
    await expect(page.getByTestId('clinics-page')).toBeVisible()
    await expect((await findClinic(page, slug)).getByTestId('clinic-status')).toHaveText('inactive')
    await page.getByTestId('status-filter').click()
    await page.getByRole('menuitem', { name: 'Active', exact: true }).click()
    await expect(page).toHaveURL(/status=active/)
    await expect(clinicRow(page, slug)).toHaveCount(0)

    await page.goto(`/portal/${slug}`)
    await expect(page.getByTestId('clinic-inactive')).toBeVisible()
    await expect(page.getByTestId('login-button')).toBeDisabled()
  })

  test('shows a seeded clinic’s team and patients', async ({ page }) => {
    await loginViaUi(page, 'admin')
    await openClinic(page, clinic('northPaws').slug)
    await page.getByTestId('tab-team').click()
    await expect(page).toHaveURL(/tab=team/)
    await expect(
      page.getByTestId('staff-item').filter({ hasText: user('benCarter').displayName }),
    ).toBeVisible()

    await page.getByTestId('tab-patients').click()
    const patients = page.getByTestId('patients-table')
    await patients.getByTestId('patients-search').fill(pet('luna').name)
    await expect(patients.getByTestId('patient-item').filter({ hasText: pet('luna').name })).toBeVisible()
    await patients.getByTestId('patients-search').fill(pet('rocky').name)
    await expect(patients.getByTestId('patients-empty')).toBeVisible()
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
