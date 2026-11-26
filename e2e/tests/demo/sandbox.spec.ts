import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { endDemo, sandboxSlug, startDemo, switchTo } from '../../fixtures/demo.js';

test.afterEach(({ page }) => endDemo(page));

test.describe('the optional demo', () => {
  test('login, sign-up and the demo live side by side', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('demo-callout')).toBeVisible();
    await page.goto('/signup');
    await expect(page.getByTestId('demo-callout')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Create your clinic' })).toBeVisible();
    await loginViaUi(page, 'benCarter');
    await expect(page.getByTestId('demo-banner')).toHaveCount(0);
  });

  test('a visitor gets a seeded sandbox and plays both sides', async ({ page }) => {
    await startDemo(page);
    await expect(page).toHaveURL(/\/clinic\/today/);
    await expect(page.getByTestId('today-page')).toContainText('Miso');
    await expect(page.getByTestId('today-page')).toContainText('Booster vaccination');
    await switchTo(page, 'owner');
    await expect(page.getByTestId('owner-shell')).toContainText('Biscuit');
    await expect(page.getByTestId('owner-shell')).toContainText('Overdue');
    await switchTo(page, 'vet');
    await expect(page.getByTestId('vet-shell')).toBeVisible();
  });

  test('two visitors never share a sandbox', async ({ browser }) => {
    const first = await browser.newPage();
    const second = await browser.newPage();
    await startDemo(first);
    await startDemo(second);
    await switchTo(first, 'owner');
    await switchTo(second, 'owner');
    expect(sandboxSlug(first)).not.toBe(sandboxSlug(second));
    await first.close();
    await second.close();
  });

  test('nothing answers a pet owner by itself: the message waits for the vet', async ({ page }) => {
    await startDemo(page);
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/messages`);
    await page.locator('a[href*="/messages/"]').first().click();
    await expect(page.getByTestId('chat-message').first()).toBeVisible();
    const before = await page.getByTestId('chat-message').count();
    await page.getByTestId('reply-input').fill('Can Miso eat before the booster?');
    await page.getByTestId('send-reply-button').click();
    await expect(page.getByTestId('chat-message')).toHaveCount(before + 1);
    await switchTo(page, 'vet');
    await page.goto('/clinic/inbox');
    await page.locator('a[href*="/clinic/inbox/"]').first().click();
    await expect(page.getByTestId('chat-message').last()).toContainText('Can Miso eat before the booster?');
    await page.getByTestId('reply-input').fill('Yes, a light meal is fine.');
    await page.getByTestId('send-reply-button').click();
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/messages`);
    await page.locator('a[href*="/messages/"]').first().click();
    await expect(page.getByTestId('chat-message').last()).toContainText('Yes, a light meal is fine.');
  });

  test('the guide ticks the message steps off from the sandbox data', async ({ page }) => {
    await startDemo(page);
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/messages`);
    await page.locator('a[href*="/messages/"]').first().click();
    await page.getByTestId('reply-input').fill('Hello from the guide test');
    await page.getByTestId('send-reply-button').click();
    await page.getByTestId('demo-guide-button').click();
    await page.getByTestId('tutorial-steps-messages').click();
    await expect(page.getByTestId('tutorial-step-messages-0')).toHaveAttribute('data-done', 'true', {
      timeout: 20_000,
    });
  });

  test('account changes that would lock the visitor out are hidden in the demo', async ({ page }) => {
    await startDemo(page);
    await page.goto('/clinic/settings?tab=account');
    await expect(page.getByTestId('profile-name-input')).toBeVisible();
    await expect(page.getByText('Change password')).toHaveCount(0);
    await expect(page.getByTestId('settings-tab-guide')).toHaveCount(0);
    await page.getByTestId('demo-guide-button').click();
    await page.getByTestId('tutorial-start-around-vet').click();
    await expect(page.getByTestId('tour-card')).toBeVisible();
  });

  test('nothing can be uploaded in the demo', async ({ page }) => {
    await startDemo(page);
    await page.goto('/clinic/patients');
    await page.locator('a[href*="/clinic/patients/"]').first().click();
    await page.getByTestId('tab-files').click();
    await expect(page.getByTestId('tab-files')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('upload-file-button')).toHaveCount(0);
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/messages`);
    await page.locator('a[href*="/messages/"]').first().click();
    await expect(page.getByTestId('reply-input')).toBeVisible();
    await expect(page.getByTestId('photo-input')).toHaveCount(0);
    await page.goto(`/portal/${sandboxSlug(page)}/pets`);
    await page.locator('a[href*="/pets/"]').first().click();
    await expect(page.getByTestId('view-photo-button')).toBeVisible();
    await expect(page.getByTestId('upload-photo-button')).toHaveCount(0);
  });
});
