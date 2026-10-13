import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic } from '../../fixtures/seed.js'

// Step 21: the fake provider calls one tool and quotes its result, so the trace and the answer are deterministic.
test.describe('admin analytics', () => {
  test('asks a question for one clinic and sees the answer with the tool trace', async ({ page }) => {
    await loginViaUi(page, 'admin')
    await page.getByTestId('nav-analytics').click()
    await expect(page.getByTestId('analytics-page')).toBeVisible()
    await page.getByTestId('analytics-clinic-select').selectOption({ label: clinic('southTails').name })
    await page.getByTestId('analytics-question-input').fill('How many appointments does this clinic have?')
    await page.getByTestId('analytics-ask-button').click()
    const entry = page.getByTestId('analytics-entry').first()
    await expect(entry.getByTestId('analytics-answer')).toContainText('Based on the data:')
    await expect(entry.getByTestId('analytics-tool-call')).toHaveCount(1)
    await expect(entry.getByTestId('analytics-tool-call')).toContainText('countAppointments')
    await expect(entry.getByTestId('analytics-tool-call')).toContainText(clinic('southTails').id)
    await expect(entry.getByTestId('analytics-tool-call')).toContainText('"count":')
  })

  test('example chips fill the question', async ({ page }) => {
    await loginViaUi(page, 'admin')
    await page.goto('/admin/analytics')
    await page.getByTestId('analytics-example').first().click()
    await expect(page.getByTestId('analytics-question-input')).not.toHaveValue('')
  })
})
