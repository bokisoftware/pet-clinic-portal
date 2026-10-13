import { expect, test } from '@playwright/test'
import { apiAs } from '../../fixtures/api.js'
import { clinic } from '../../fixtures/seed.js'

// ADR 0009: staff see their owner-portal link and can rename the portal. The rename happens on a clinic
// created for this test, so parallel specs against the seeded clinics are unaffected.
test.describe('clinic settings', () => {
  test('shows the portal link and renames the portal', async ({ page }) => {
    const stamp = Date.now()
    const admin = await apiAs('admin')
    const created = await admin.post('/api/v1/clinics', {
      data: {
        slug: `settings-${stamp}`,
        name: 'Settings Clinic',
        address: '1 Config Lane',
        timezone: 'Europe/Vienna',
        openingHours: {
          mon: { open: '09:00', close: '17:00' },
          tue: null,
          wed: null,
          thu: null,
          fri: null,
          sat: null,
          sun: null,
        },
      },
    })
    expect(created.status()).toBe(201)
    const { id } = (await created.json()) as { id: string }
    const vetEmail = `settings.vet.${stamp}@example.com`
    expect(
      (
        await admin.post(`/api/v1/clinics/${id}/staff`, {
          data: { email: vetEmail, password: 'Passw0rd!', displayName: 'Dr Config' },
        })
      ).status(),
    ).toBe(201)
    await admin.dispose()

    await page.goto('/')
    await page.getByTestId('email-input').fill(vetEmail)
    await page.getByTestId('password-input').fill('Passw0rd!')
    await page.getByTestId('login-button').click()
    await expect(page.getByTestId('vet-shell')).toBeVisible()
    await page.getByTestId('nav-settings').click()
    await expect(page.getByTestId('clinic-settings-page')).toBeVisible()
    await expect(page.getByTestId('portal-link')).toHaveValue(new RegExp(`/portal/settings-${stamp}$`))
    await expect(page.getByTestId('clinic-name')).toHaveText('Settings Clinic')

    await page.getByTestId('edit-clinic-button').click()
    await page.getByTestId('clinic-slug-input').fill(`configured-${stamp}`)
    await page.getByTestId('clinic-address-input').fill('2 Config Lane')
    await page.getByTestId('save-clinic-button').click()
    await expect(page.getByTestId('clinic-slug')).toHaveText(`configured-${stamp}`)
    await expect(page.getByTestId('clinic-address')).toHaveText('2 Config Lane')
    await expect(page.getByTestId('portal-link')).toHaveValue(new RegExp(`/portal/configured-${stamp}$`))

    // The renamed portal is where owners now log in.
    await page.goto(`/portal/configured-${stamp}`)
    await expect(page.getByTestId('login-clinic-name')).toHaveText('Settings Clinic')
  })

  test('a vet cannot edit another clinic; the portal name must be unique', async () => {
    const ana = await apiAs('anaNovak')
    expect(
      (await ana.patch(`/api/v1/clinics/${clinic('southTails').id}`, { data: { name: 'x' } })).status(),
    ).toBe(403)
    expect(
      (
        await ana.patch(`/api/v1/clinics/${clinic('northPaws').id}`, {
          data: { slug: clinic('southTails').slug },
        })
      ).status(),
    ).toBe(409)
    await ana.dispose()
  })
})
