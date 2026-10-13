import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, manifest } from '../../fixtures/seed.js'

const url = (key: string) => `/c/${clinic('northPaws').slug}/vet/appointments/${manifest().appointments[key]}`

test.describe('vet appointment actions', () => {
  test('confirm a requested appointment, then complete it', async ({ page }) => {
    await loginViaUi(page, 'anaNovak')
    await page.goto(url('maxFollowUpRequested'))
    await expect(page.getByTestId('appointment-status')).toHaveText('requested')
    await expect(page.getByTestId('appointment-triage-note')).toBeVisible()
    await page.getByTestId('confirm-button').click()
    await expect(page.getByTestId('appointment-status')).toHaveText('confirmed')
    await page.getByTestId('complete-button').click()
    await expect(page.getByTestId('appointment-status')).toHaveText('completed')
    await expect(page.getByTestId('confirm-button')).toHaveCount(0)
    await expect(page.getByTestId('cancel-button')).toHaveCount(0)
  })

  test('only the assigned vet can complete; a colleague can still mark no-show', async ({ page }) => {
    await loginViaUi(page, 'anaNovak') // Luna's check-up is Ben's
    await page.goto(url('lunaCheckupConfirmed'))
    await expect(page.getByTestId('appointment-status')).toHaveText('confirmed')
    await expect(page.getByTestId('complete-button')).toHaveCount(0)
    await page.getByTestId('no-show-button').click()
    await expect(page.getByTestId('appointment-status')).toHaveText('no show')
  })

  test('cancelling as staff requires a reason and shows it', async ({ page }) => {
    await loginViaUi(page, 'luciaRomero')
    await page.goto(
      `/c/${clinic('southTails').slug}/vet/appointments/${manifest().appointments['biscuitDentalConfirmed']}`,
    )
    await page.getByTestId('cancel-button').click()
    await expect(page.getByTestId('confirm-cancel-button')).toBeDisabled()
    await page.getByTestId('cancel-reason-input').fill('Equipment maintenance')
    await page.getByTestId('confirm-cancel-button').click()
    await expect(page.getByTestId('appointment-status')).toHaveText('cancelled')
    await expect(page.getByTestId('appointment-cancel-reason')).toHaveText('Equipment maintenance')
  })

  test("a vet from another clinic cannot open this clinic's appointment", async ({ page }) => {
    await loginViaUi(page, 'weiChen')
    await page.goto(
      `/c/${clinic('southTails').slug}/vet/appointments/${manifest().appointments['maxFollowUpRequested']}`,
    )
    await expect(page.getByTestId('error-state')).toBeVisible()
    await expect(page.getByTestId('appointment-pet-name')).toHaveCount(0)
  })
})
