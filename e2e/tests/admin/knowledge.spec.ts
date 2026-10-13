import { expect, test } from '@playwright/test'
import { loginViaUi } from '../../fixtures/auth.js'
import { clinic, manifest } from '../../fixtures/seed.js'

test.describe('admin knowledge base', () => {
  test('lists the seeded articles with chunk counts and creates a new one', async ({ page }) => {
    await loginViaUi(page, 'admin')
    await page.getByTestId('nav-knowledge').click()
    await expect(page.getByTestId('knowledge-page')).toBeVisible()
    const items = page.getByTestId('article-item')
    await expect(items).toHaveCount(Object.keys(manifest().knowledgeArticles).length)
    await expect(items.filter({ hasText: 'Rabbit dental health basics' })).toContainText(
      clinic('southTails').name,
    )
    await expect(items.filter({ hasText: 'Core vaccination schedules' })).toContainText('Global')
    for (const chunk of await items.getByTestId('article-chunks').allTextContents())
      expect(Number(chunk)).toBeGreaterThanOrEqual(1)

    const title = `Grooming at home ${Date.now()}`
    await page.getByTestId('create-article-button').click()
    await page.getByTestId('article-title-input').fill(title)
    await page.getByTestId('article-clinic-select').selectOption({ label: clinic('northPaws').name })
    await page.getByTestId('article-species-input').fill('dog, cat')
    await page
      .getByTestId('article-body-input')
      .fill('Brush gently in the direction of the coat.\n\nKeep sessions short and reward calm behaviour.')
    await page.getByTestId('save-article-button').click()
    await expect(page.getByTestId('article-form-dialog')).toHaveCount(0)
    const row = items.filter({ hasText: title })
    await expect(row).toBeVisible()
    await expect(row.getByTestId('article-chunks')).toHaveText('1')
    await expect(row).toContainText('published')

    await row.getByTestId('edit-article-button').click()
    await page.getByTestId('article-published-checkbox').click()
    await page.getByTestId('save-article-button').click()
    await expect(row).toContainText('draft')
  })
})
