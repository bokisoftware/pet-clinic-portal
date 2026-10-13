import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, pet, user } from '../../fixtures/seed.js'

/** A Monday at least two weeks out, as YYYY-MM-DD (both clinics are open on Mondays). */
function mondayTwoWeeksOut(): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + 14)
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

test.describe('owner booking', () => {
  test('books a slot with a vet (staff → date → slot) and then cancels it', async ({ page }) => {
    await loginViaUi(page, 'samRiversSouth')
    await page.getByTestId('nav-appointments').click()
    await expect(page.getByTestId('appointments-page')).toBeVisible()
    await expect(page.getByTestId('appointments-upcoming').getByTestId('appointment-item')).toHaveCount(1) // Biscuit dental, confirmed

    await page.getByTestId('new-appointment-button').click()
    await expect(page.getByTestId('book-appointment-page')).toBeVisible()
    await expect(page.getByTestId('pet-select')).toHaveValue(pet('biscuit').id)
    await page.locator(`[data-testid="staff-item"][data-vet-id="${user('weiChen').id}"]`).click()
    await page.getByTestId('date-input').fill(mondayTwoWeeksOut())
    await page.getByTestId('duration-select').selectOption('30')
    const slots = page.getByTestId('slot-item')
    await expect(slots.first()).toBeVisible()
    const chosen = await slots.first().getAttribute('data-starts-at')
    await slots.first().click()
    await page.getByTestId('reason-input').fill('Nail trim and check-up')
    await page.getByTestId('book-button').click()

    await expect(page).toHaveURL(/\/portal\/[^/]+\/appointments$/)
    const upcoming = page.getByTestId('appointments-upcoming').getByTestId('appointment-item')
    await expect(upcoming).toHaveCount(2)
    const mine = upcoming.filter({ hasText: 'Nail trim and check-up' })
    await expect(mine.getByTestId('appointment-status')).toHaveText('requested')
    expect(chosen).not.toBeNull()

    await mine.getByTestId('cancel-appointment-button').click()
    await page.getByTestId('confirm-button').click()
    await expect(upcoming).toHaveCount(1)
    await expect(
      page
        .getByTestId('appointments-past')
        .getByTestId('appointment-item')
        .filter({ hasText: 'Nail trim and check-up' })
        .getByTestId('appointment-status'),
    ).toHaveText('cancelled')
  })

  test('a booked slot disappears from availability for that vet', async ({ page }) => {
    await loginViaUi(page, 'miaWalker')
    await page.goto(`/portal/${clinic('northPaws').slug}/appointments/new`)
    await page.locator(`[data-testid="staff-item"][data-vet-id="${user('anaNovak').id}"]`).click()
    await page.getByTestId('date-input').fill(mondayTwoWeeksOut())
    const slots = page.getByTestId('slot-item')
    await expect(slots.first()).toBeVisible()
    const before = await slots.count()
    expect(before).toBeGreaterThan(0)
    const first = await slots.nth(2).getAttribute('data-starts-at')
    await slots.nth(2).click()
    await page.getByTestId('reason-input').fill('Ear re-check')
    await page.getByTestId('book-button').click()
    await expect(page).toHaveURL(/\/portal\/[^/]+\/appointments$/)

    await page.getByTestId('new-appointment-button').click()
    await page.locator(`[data-testid="staff-item"][data-vet-id="${user('anaNovak').id}"]`).click()
    await page.getByTestId('date-input').fill(mondayTwoWeeksOut())
    await expect(page.getByTestId('slot-item').first()).toBeVisible()
    await expect(page.locator(`[data-testid="slot-item"][data-starts-at="${first}"]`)).toHaveCount(0)
  })
})
