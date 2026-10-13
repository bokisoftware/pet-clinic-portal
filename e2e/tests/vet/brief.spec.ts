import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, manifest } from '../../fixtures/seed.js'

// Step 20: the pre-visit brief on an open appointment, computed from Max's seeded file.
test.describe('vet brief', () => {
  test('shows reason, triage, weight trend, due vaccination and the last records', async ({ page }) => {
    await loginViaUi(page, 'benCarter') // same clinic, not the assigned vet: the brief is for any vet of the clinic
    await page.goto(
      `/c/${clinic('northPaws').slug}/vet/appointments/${manifest().appointments['maxFollowUpRequested']}`,
    )
    const brief = page.getByTestId('brief-panel')
    await expect(brief).toBeVisible()
    await expect(page.getByTestId('brief-reason')).toHaveText('Follow-up on ear infection')
    await expect(page.getByTestId('brief-triage')).toContainText('soon')
    // Other specs may weigh Max in parallel, so assert the shape (a weight with a trend) rather than the seeded values.
    await expect(page.getByTestId('brief-weight')).toContainText(/\d+(\.\d+)? kg/)
    await expect(page.getByTestId('brief-weight-delta')).toContainText(/kg since the previous weighing/)
    await expect(page.getByTestId('brief-vaccination')).toHaveCount(1)
    await expect(page.getByTestId('brief-vaccination')).toContainText('Rabies')
    await expect(page.getByTestId('brief-record')).toHaveCount(5)
  })
})
