import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, pet } from '../../fixtures/seed.js'

test.describe('owner records', () => {
  test('shows the seeded timeline with the visit summary and adds a weight and a note', async ({ page }) => {
    await loginViaUi(page, 'miaWalker')
    await page.goto(`/portal/${clinic('northPaws').slug}/pets/${pet('max').id}?tab=records`)
    await expect(page.getByTestId('record-categories')).toBeVisible()
    const items = page.getByTestId('record-item')
    await expect(items.first()).toBeVisible()
    const before = await items.count()
    expect(before).toBeGreaterThan(8)
    await expect(page.getByTestId('record-summary').first()).toContainText('ear')
    await expect(items.filter({ hasText: 'Rabies' })).toHaveCount(1)

    await page.getByTestId('add-record-button').click()
    await page.getByTestId('record-kg-input').fill('33.2')
    await page.getByTestId('save-record-button').click()
    await expect(page.getByTestId('add-record-dialog')).toHaveCount(0)
    await expect(items).toHaveCount(before + 1)
    await expect(items.filter({ hasText: '33.2 kg' })).toHaveCount(1)

    await page.getByTestId('add-record-button').click()
    await page.getByTestId('record-kind-select').selectOption('note')
    await page.getByTestId('record-note-input').fill('Slept through the night')
    await page.getByTestId('save-record-button').click()
    await expect(items).toHaveCount(before + 2)
    await expect(items.filter({ hasText: 'Slept through the night' })).toHaveCount(1)

    await page.getByTestId('record-category-measurements').click()
    await expect(page).toHaveURL(/category=measurements/)
    await expect(items.first()).toContainText('33.2 kg')
    await expect(page.locator('[data-testid="record-item"]:not([data-kind="weight"])')).toHaveCount(0)
  })

  test('a weight of zero is rejected before it reaches the API', async ({ page }) => {
    await loginViaUi(page, 'noahReed')
    await page.goto(`/portal/${clinic('southTails').slug}/pets/${pet('rocky').id}?tab=records`)
    await page.getByTestId('add-record-button').click()
    await page.getByTestId('record-kg-input').fill('0')
    await page.getByTestId('save-record-button').click()
    await expect(page.getByTestId('add-record-dialog')).toContainText('Must be above 0')
  })
})
