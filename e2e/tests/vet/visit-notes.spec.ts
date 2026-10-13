import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, manifest, pet } from '../../fixtures/seed.js'

// Step 19: the assigned vet drafts a structured visit from raw notes (records agent) and saves it; the owner then
// sees the plain-language summary in the pet's timeline. Uses Rocky's completed visit (Wei) so parallel specs
// that touch Max are unaffected.
test.describe('visit notes', () => {
  test('draft from notes, edit, save; owner sees the summary', async ({ browser }) => {
    const vetContext = await browser.newContext()
    const vetPage = await vetContext.newPage()
    await loginViaUi(vetPage, 'weiChen')
    await vetPage.goto(
      `/c/${clinic('southTails').slug}/vet/appointments/${manifest().appointments['rockyLimpingCompleted']}`,
    )
    await expect(vetPage.getByTestId('visit-notes-editor')).toBeVisible()
    await vetPage
      .getByTestId('visit-notes-input')
      .fill('Soft-tissue strain, right foreleg\nRest for two weeks, anti-inflammatory for 5 days')
    await vetPage.getByTestId('draft-from-notes-button').click()
    await expect(vetPage.getByTestId('visit-draft')).toBeVisible()
    await expect(vetPage.getByTestId('draft-diagnosis-input')).toHaveValue(
      'Soft-tissue strain, right foreleg',
    )
    await expect(vetPage.getByTestId('draft-medication-row')).toHaveCount(1)
    await vetPage.getByTestId('draft-medication-name-input').fill('Anti-inflammatory tablets')
    await vetPage.getByTestId('draft-medication-dosage-input').fill('1 tablet with food, once daily')
    await vetPage.getByTestId('draft-medication-days-input').fill('5')
    await vetPage.getByTestId('save-visit-button').click()
    await expect(vetPage.getByTestId('visit-saved')).toContainText('Rocky was seen today')
    await vetContext.close()

    const ownerContext = await browser.newContext()
    const ownerPage = await ownerContext.newPage()
    await loginViaUi(ownerPage, 'noahReed')
    await ownerPage.goto(`/c/${clinic('southTails').slug}/owner/pets/${pet('rocky').id}`)
    // Other specs may add records to Rocky in parallel, so find this visit by its diagnosis rather than by position.
    const visit = ownerPage
      .getByTestId('record-item')
      .filter({ hasText: 'Soft-tissue strain, right foreleg' })
    await expect(visit).toHaveCount(1)
    await expect(visit).toHaveAttribute('data-kind', 'visit')
    await expect(visit.getByTestId('record-summary')).toContainText('Rocky was seen today')
    await ownerContext.close()
  })
})
