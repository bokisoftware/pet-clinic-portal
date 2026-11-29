import { expect, test } from '@playwright/test';
import { loginViaUi, submitLogin } from '../../fixtures/auth.js';
import { credentials, loginUrl, user, userKeys } from '../../fixtures/seed.js';

test.describe('seeded credentials', () => {
  for (const key of userKeys()) {
    test(`${key} logs in and lands on the ${user(key).role} portal`, async ({ page }) => {
      const c = credentials(key);
      await loginViaUi(page, key);
      await expect(page.getByTestId('shell-user-name')).toHaveText(user(key).displayName);

      const expected = user(key).expectedUnread;
      await expect(page.getByTestId('notification-bell')).toBeVisible();
      if (expected === 0) await expect(page.getByTestId('notification-badge')).toBeHidden();
      else await expect(page.getByTestId('notification-badge')).toHaveText(String(expected));

      await page.getByTestId('logout-button').click();
      await expect(page).toHaveURL(c.role === 'owner' ? loginUrl(key) : '/');
      await expect(page.getByTestId(c.role === 'owner' ? 'login-page' : 'landing-page')).toBeVisible();
    });
  }

  test('a wrong password shows an error and stays on the login page', async ({ page }) => {
    const c = credentials('miaWalker');
    await page.goto(loginUrl('miaWalker'));
    await submitLogin(page, c.email, 'definitely-wrong');
    await expect(page.getByTestId('login-error')).toContainText('Invalid credentials');
    await expect(page).toHaveURL(loginUrl('miaWalker'));
  });

  test('a session survives a reload through the refresh cookie', async ({ page }) => {
    await loginViaUi(page, 'annJames');
    await page.reload();
    await expect(page.getByTestId('vet-shell')).toBeVisible();
  });
});
