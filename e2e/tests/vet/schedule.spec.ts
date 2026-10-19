import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { manifest, pet } from '../../fixtures/seed.js'

// Ana (north-paws): seeded Max follow-up next business day (requested, "soon"); Ben has Luna's check-up in 3 business days.
test.describe('vet schedule', () => {
  test('shows my appointments for the week and the whole clinic on request', async ({ page }) => {
    await loginViaUi(page, 'anaNovak')
    await expect(page.getByTestId('schedule-page')).toBeVisible()
    await page.getByTestId('view-week-button').click()
    await expect(page.getByTestId('day-view')).toHaveCount(7)

    // Walk forward until Max's seeded follow-up shows up (next business day may fall in next week).
    const maxCard = page.locator(
      `[data-testid="appointment-item"][data-appointment-id="${manifest().appointments['maxFollowUpRequested']}"]`,
    )
    for (let i = 0; i < 3 && (await maxCard.count()) === 0; i++) await page.getByTestId('next-button').click()
    await expect(maxCard).toBeVisible()
    await expect(maxCard).toContainText(pet('max').name)
    await expect(maxCard.getByTestId('appointment-urgency')).toHaveText('soon')
    // Status is not asserted: the appointment spec may have confirmed or completed it in another worker.
    await expect(maxCard).toHaveAttribute('data-status', /requested|confirmed|completed/)

    // Back to this week; the button is disabled when the walk above never left it.
    const today = page.getByTestId('today-button')
    if (await today.isEnabled()) await today.click()
    await page.getByTestId('scope-clinic-button').click()
    const lunaCard = page.locator(
      `[data-testid="appointment-item"][data-appointment-id="${manifest().appointments['lunaCheckupConfirmed']}"]`,
    )
    for (let i = 0; i < 3 && (await lunaCard.count()) === 0; i++)
      await page.getByTestId('next-button').click()
    await expect(lunaCard).toBeVisible()
    await expect(lunaCard).toContainText('Dr. Ben Carter')
  })

  test('day view navigates one day at a time', async ({ page }) => {
    await loginViaUi(page, 'weiChen')
    await page.getByTestId('view-day-button').click()
    await expect(page.getByTestId('day-view')).toHaveCount(1)
    const first = await page.getByTestId('day-view').getAttribute('data-date')
    await page.getByTestId('next-button').click()
    const second = await page.getByTestId('day-view').getAttribute('data-date')
    expect(second).not.toBe(first)
  })
})
