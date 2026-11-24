import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { clinic } from '../../fixtures/seed.js';

test.describe('admin analytics', () => {
  test('asks a question for one clinic and sees the answer with the tool trace', async ({ page }) => {
    await loginViaUi(page, 'admin');
    await page.getByTestId('nav-analytics').click();
    await expect(page.getByTestId('analytics-page')).toBeVisible();
    await page.getByTestId('analytics-clinic-filter').click();
    await page.getByRole('menuitem', { name: clinic('southTails').name }).click();
    await expect(page).toHaveURL(/clinic=/);
    await page.getByTestId('analytics-question-input').fill('How many appointments does this clinic have?');
    await page.getByTestId('analytics-ask-button').click();
    const entry = page.getByTestId('analytics-entry').first();
    await expect(entry.getByTestId('analytics-answer')).toContainText(/\d+ appointments?\./);
    await expect(entry).toContainText(clinic('southTails').name);
    const toolCall = entry.getByTestId('analytics-tool-call');
    await expect(toolCall).toBeHidden();
    await entry.getByTestId('analytics-trace-toggle').click();
    await expect(toolCall).toHaveCount(1);
    await expect(toolCall).toBeVisible();
    await expect(toolCall).toContainText('Count appointments');
    await expect(toolCall).toContainText(clinic('southTails').name);
    await expect(toolCall).not.toContainText(clinic('southTails').id);
    await expect(toolCall).toContainText('count:');
  });
});
