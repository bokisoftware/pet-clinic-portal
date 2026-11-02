import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { manifest } from '../../fixtures/seed.js';

test.describe('vet brief', () => {
  test('shows reason, triage, weight trend, due vaccination and the last records', async ({ page }) => {
    await loginViaUi(page, 'benCarter');
    await page.goto(`/clinic/appointments/${manifest().appointments['maxFollowUpRequested']}`);
    const brief = page.getByTestId('brief-panel');
    await expect(brief).toBeVisible();
    await expect(page.getByTestId('appointment-reason')).toHaveText('Follow-up on ear infection');
    await expect(page.getByTestId('appointment-urgency')).toHaveText('soon');
    await expect(page.getByTestId('brief-triage')).not.toBeEmpty();
    await expect(page.getByTestId('brief-weight')).toContainText(/\d+(\.\d+)? kg/);
    await expect(page.getByTestId('brief-weight-delta')).toContainText(/kg since the previous weighing/);
    await expect(page.getByTestId('brief-vaccination')).toHaveCount(1);
    await expect(page.getByTestId('brief-vaccination')).toContainText('Rabies');
    await expect(page.getByTestId('brief-record')).toHaveCount(5);
  });
});
