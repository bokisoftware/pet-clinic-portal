import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, pet } from '../../fixtures/seed.js'

test.describe('owner records', () => {
  test('shows the seeded timeline with the visit summary and adds a weight and a note', async ({ page }) => {
    await loginViaUi(page, 'miaWalker')
    await page.goto(`/c/${clinic('northPaws').slug}/owner/pets/${pet('max').id}`)
    await expect(page.getByTestId('record-timeline')).toBeVisible()
    const items = page.getByTestId('record-item')
    await expect(items).toHaveCount(8) // Max's seeded records (section 16.4)
    await expect(page.getByTestId('record-summary').first()).toContainText('ear')
    await expect(items.filter({ hasText: 'Rabies' })).toHaveCount(1)

    await page.getByTestId('add-record-button').click()
    await page.getByTestId('record-kg-input').fill('33.2')
    await page.getByTestId('save-record-button').click()
    await expect(page.getByTestId('add-record-dialog')).toHaveCount(0)
    await expect(items).toHaveCount(9)
    await expect(items.first()).toContainText('33.2 kg')

    await page.getByTestId('add-record-button').click()
    await page.getByTestId('record-kind-select').selectOption('note')
    await page.getByTestId('record-note-input').fill('Slept through the night')
    await page.getByTestId('save-record-button').click()
    await expect(items).toHaveCount(10)
    await expect(items.filter({ hasText: 'Slept through the night' })).toHaveCount(1)
  })

  test('a weight of zero is rejected before it reaches the API', async ({ page }) => {
    await loginViaUi(page, 'noahReed')
    await page.goto(`/c/${clinic('southTails').slug}/owner/pets/${pet('rocky').id}`)
    await page.getByTestId('add-record-button').click()
    await page.getByTestId('record-kg-input').fill('0')
    await page.getByTestId('save-record-button').click()
    await expect(page.getByTestId('add-record-dialog')).toContainText('Must be above 0')
  })
})
