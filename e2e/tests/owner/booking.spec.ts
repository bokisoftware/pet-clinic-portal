import { expect, test, type Page } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, pet, user } from '../../fixtures/seed.js'

function mondayTwoWeeksOut(): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + 14)
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

async function chooseVetAndDay(page: Page, vetKey: string): Promise<void> {
  await page.locator(`[data-testid="staff-item"][data-vet-id="${user(vetKey).id}"]`).click()
  await page.getByTestId('booking-next-button').click()
  await page.getByTestId('date-input').fill(mondayTwoWeeksOut())
}

async function finishBooking(page: Page, reason: string): Promise<void> {
  await page.getByTestId('booking-next-button').click()
  await page.getByTestId('reason-input').fill(reason)
  await page.getByTestId('booking-next-button').click()
  await expect(page.getByTestId('booking-review')).toContainText(reason)
  await page.getByTestId('book-button').click()
  await expect(page).toHaveURL(/\/portal\/[^/]+\/appointments$/)
}

test.describe('owner booking', () => {
  test('books a slot with a vet (pet → vet → time → reason → review) and then cancels it', async ({
    page,
  }) => {
    await loginViaUi(page, 'samRiversSouth')
    await page.getByTestId('nav-appointments').click()
    await expect(page.getByTestId('appointments-page')).toBeVisible()
    const upcoming = page.getByTestId('appointments-upcoming').getByTestId('appointment-item')
    await expect(upcoming).toHaveCount(1)

    await page.getByTestId('new-appointment-button').click()
    await expect(page.getByTestId('book-appointment-page')).toBeVisible()
    await expect(page.locator('[data-testid="pet-option"][aria-checked="true"]')).toHaveAttribute(
      'data-pet-id',
      pet('biscuit').id,
    )
    await page.getByTestId('booking-next-button').click()
    await chooseVetAndDay(page, 'weiChen')
    await page.getByTestId('duration-select').selectOption('30')
    const slots = page.getByTestId('slot-item')
    await expect(slots.first()).toBeVisible()
    const chosen = await slots.first().getAttribute('data-starts-at')
    await slots.first().click()
    expect(chosen).not.toBeNull()
    await finishBooking(page, 'Nail trim and check-up')

    await expect(upcoming).toHaveCount(2)
    const mine = upcoming.filter({ hasText: 'Nail trim and check-up' })
    await expect(mine.getByTestId('appointment-status')).toHaveText('requested')

    await mine.getByTestId('cancel-appointment-button').click()
    await page.getByTestId('confirm-button').click()
    await expect(upcoming).toHaveCount(1)

    await page.getByTestId('tab-past').click()
    await expect(page).toHaveURL(/tab=past/)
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
    await page.getByTestId('booking-next-button').click()
    await chooseVetAndDay(page, 'anaNovak')
    const slots = page.getByTestId('slot-item')
    await expect(slots.first()).toBeVisible()
    expect(await slots.count()).toBeGreaterThan(0)
    const first = await slots.nth(2).getAttribute('data-starts-at')
    await slots.nth(2).click()
    await finishBooking(page, 'Ear re-check')

    await page.getByTestId('new-appointment-button').click()
    await page.getByTestId('booking-next-button').click()
    await chooseVetAndDay(page, 'anaNovak')
    await expect(page.getByTestId('slot-item').first()).toBeVisible()
    await expect(page.locator(`[data-testid="slot-item"][data-starts-at="${first}"]`)).toHaveCount(0)
  })
})
