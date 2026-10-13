import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, pet, user } from '../../fixtures/seed.js'

test.describe('vet patients', () => {
  test('lists the clinic patients, filters, opens a patient and adds a vaccination', async ({ page }) => {
    await loginViaUi(page, 'benCarter')
    await page.getByTestId('nav-patients').click()
    await expect(page.getByTestId('patients-page')).toBeVisible()
    await expect(page.getByTestId('patient-item')).toHaveCount(2) // Max, Luna
    await expect(page.getByTestId('patients-table')).not.toContainText(pet('rocky').name)
    await page.getByTestId('patient-search-input').fill('lun')
    await expect(page.getByTestId('patient-item')).toHaveCount(1)
    await page.getByTestId('patient-search-input').fill('')

    await page
      .getByTestId('patient-item')
      .filter({ hasText: pet('max').name })
      .getByTestId('patient-link')
      .click()
    await expect(page.getByTestId('patient-detail-page')).toBeVisible()
    await expect(page.getByTestId('patient-name')).toHaveText(pet('max').name)
    await expect(page.getByTestId('patient-owner')).toContainText(user('miaWalker').displayName)
    const items = page.getByTestId('record-item')
    await expect(items.first()).toBeVisible()
    const before = await items.count() // other specs may have added to Max already (shared seed)
    expect(before).toBeGreaterThanOrEqual(8)

    await page.getByTestId('add-record-button').click()
    await page.getByTestId('record-kind-select').selectOption('vaccination')
    await page.getByTestId('record-vaccine-input').fill('Leptospirosis')
    await page.getByTestId('record-next-due-input').fill('2027-01-15')
    await page.getByTestId('save-record-button').click()
    await expect(page.getByTestId('add-record-dialog')).toHaveCount(0)
    await expect(items).toHaveCount(before + 1)
    await expect(items.first()).toContainText('Leptospirosis')
  })

  test('adds a visit with a medication row', async ({ page }) => {
    await loginViaUi(page, 'weiChen')
    await page.goto(`/c/${clinic('southTails').slug}/vet/patients/${pet('rocky').id}`)
    await page.getByTestId('add-record-button').click()
    await page.getByTestId('record-kind-select').selectOption('visit')
    await page.getByTestId('record-diagnosis-input').fill('Mild dermatitis')
    await page.getByTestId('add-medication-button').click()
    await page.getByTestId('visit-medication-name-input').fill('Medicated shampoo')
    await page.getByTestId('visit-medication-dosage-input').fill('Twice weekly')
    await page.getByTestId('visit-medication-days-input').fill('14')
    await page.getByTestId('save-record-button').click()
    await expect(page.getByTestId('add-record-dialog')).toHaveCount(0)
    await expect(page.getByTestId('record-item').first()).toContainText('Mild dermatitis')
  })

  test('negative: a vet from clinic B cannot open a clinic A patient', async ({ page }) => {
    await loginViaUi(page, 'weiChen') // south-tails
    await page.goto(`/c/${clinic('southTails').slug}/vet/patients/${pet('max').id}`)
    await expect(page.getByTestId('error-state')).toBeVisible()
    await expect(page.getByTestId('patient-name')).toHaveCount(0)
  })
})
