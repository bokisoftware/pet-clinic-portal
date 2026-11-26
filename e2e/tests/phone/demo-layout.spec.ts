import { expect, test } from '@playwright/test';
import { mockBilling } from '../../fixtures/billing.js';
import {
  endDemo,
  expectInViewport,
  expectNoHorizontalOverflow,
  sandboxSlug,
  startDemo,
  switchTo,
} from '../../fixtures/demo.js';

test.afterEach(({ page }) => endDemo(page));

const VET_PAGES = ['today', 'schedule', 'patients', 'inbox', 'billing', 'settings'];
const OWNER_PAGES = [
  'home',
  'pets',
  'appointments',
  'appointments/new',
  'invoices',
  'messages',
  'assistant',
  'account',
];

test.describe('phone: the demo sandbox fits the screen', () => {
  test('no clinic page scrolls sideways or pushes anything off screen', async ({ page }) => {
    await startDemo(page);
    for (const path of VET_PAGES) {
      await page.goto(`/clinic/${path}`);
      await expect(page.getByTestId('vet-shell')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await test.step(path, () => expectNoHorizontalOverflow(page));
    }
  });

  test('no owner page scrolls sideways or pushes anything off screen', async ({ page }) => {
    await startDemo(page);
    await switchTo(page, 'owner');
    const slug = sandboxSlug(page);
    for (const path of OWNER_PAGES) {
      await page.goto(`/portal/${slug}/${path}`);
      await expect(page.getByTestId('owner-shell')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await test.step(path, () => expectNoHorizontalOverflow(page));
    }
  });

  test('the demo banner is one slim row and hides the clinic footer', async ({ page }) => {
    await startDemo(page);
    const banner = await page.getByTestId('demo-banner').boundingBox();
    expect(banner?.height).toBeLessThanOrEqual(56);
    await expectInViewport(page, 'demo-switch-button');
    await expectInViewport(page, 'demo-guide-button');
    await expect(page.getByTestId('demo-ai-left')).toContainText('AI requests left');
    await expect(page.getByTestId('shell-footer')).toBeHidden();
  });

  test('the booking wizard keeps its actions at the bottom of the screen', async ({ page }) => {
    await startDemo(page);
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/appointments/new`);
    await expect(page.getByTestId('book-appointment-page')).toBeVisible();
    const next = await page.getByTestId('booking-next-button').boundingBox();
    const viewport = page.viewportSize();
    expect(next).not.toBeNull();
    expect((next?.y ?? 0) + (next?.height ?? 0)).toBeGreaterThan((viewport?.height ?? 0) - 90);
    await expectInViewport(page, 'booking-next-button');
  });

  test('billing shows bars inside the chart and invoices as cards', async ({ page }) => {
    await mockBilling(page);
    await startDemo(page);
    await page.goto('/clinic/billing');
    const chart = page.locator('.revenue-chart');
    await expect(chart).toBeVisible();
    await expect(chart.locator('.MuiBarElement-root').first()).toBeVisible();
    const frame = await chart.boundingBox();
    const bars = await chart
      .locator('.MuiBarElement-root')
      .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().top));
    expect(bars.length).toBeGreaterThan(0);
    for (const top of bars) expect(top).toBeGreaterThanOrEqual((frame?.y ?? 0) - 1);
    await expect(page.locator('table[data-testid="invoices-table"]')).toHaveCount(0);
    await expect(page.getByTestId('invoice-row').first()).toBeVisible();
    await page
      .getByTestId('invoice-row')
      .first()
      .evaluate((row) => row.scrollIntoView({ block: 'center' }));
    await expectInViewport(page, 'invoice-row');
  });

  test('an invoice shows every amount on screen', async ({ page }) => {
    await mockBilling(page);
    await startDemo(page);
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/invoices`);
    await page.locator('a[href*="/invoices/"]').last().click();
    await expect(page.getByTestId('invoice-line').first()).toBeVisible();
    await expectInViewport(page, 'invoice-total');
    await expectNoHorizontalOverflow(page);
  });

  test('patient tabs scroll to the last tab', async ({ page }) => {
    await startDemo(page);
    await page.goto('/clinic/patients');
    await page.locator('a[href*="/clinic/patients/"]').first().click();
    await expect(page.getByTestId('patient-detail-page')).toBeVisible();
    await page.getByTestId('tab-files').click();
    await expect(page.getByTestId('tab-files')).toHaveAttribute('aria-selected', 'true');
    await expectInViewport(page, 'tab-files');
  });

  test('a conversation fills the screen with the composer in reach', async ({ page }) => {
    await startDemo(page);
    await page.goto('/clinic/inbox');
    await page.locator('a[href*="/clinic/inbox/"]').first().click();
    await expect(page.getByTestId('conversation-thread')).toBeVisible();
    await expectInViewport(page, 'reply-input');
    await expectInViewport(page, 'send-reply-button');
    const scrolls = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(scrolls).toBeLessThanOrEqual(1);
  });

  test('inbox filters fit on one screen', async ({ page }) => {
    await startDemo(page);
    await page.goto('/clinic/inbox');
    for (const id of ['inbox-open', 'inbox-closed', 'inbox-mine', 'inbox-unread'])
      await expectInViewport(page, id);
  });

  test('the tour opens the menu for menu steps and Escape closes both', async ({ page }) => {
    await page.goto('/demo');
    await page.getByTestId('start-demo-button').click();
    await expect(page.getByTestId('tour-card')).toBeVisible();
    await page.getByTestId('tour-next').click();
    await expect(page.locator('.app-shell-drawer')).toBeVisible();
    await expectInViewport(page, 'tour-card');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('tour-card')).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('demo-banner')).toBeVisible();
    await expect(page.getByTestId('tour-card')).toHaveCount(0);
  });

  test('the guide opens full width and closes', async ({ page }) => {
    await startDemo(page);
    await page.getByTestId('demo-guide-button').click();
    await expect(page.getByTestId('tutorial-visit')).toBeVisible();
    await expect
      .poll(async () => {
        const box = await page.getByTestId('guide-close').boundingBox();
        return box ? box.x + box.width : Infinity;
      })
      .toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
    await page.getByTestId('guide-close').click();
    await expect(page.getByTestId('tutorial-visit')).toHaveCount(0);
  });

  test('the login page offers the demo next to the login form', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('demo-callout')).toBeVisible();
    await expect(page.getByTestId('login-button')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByTestId('try-demo-button').click();
    await expect(page).toHaveURL(/\/demo$/);
    await expectNoHorizontalOverflow(page);
  });

  test('the guide starts a walkthrough on a phone, and a task step folds out of the way', async ({
    page,
  }) => {
    await startDemo(page);
    await page.getByTestId('demo-guide-button').click();
    await page.getByTestId('tutorial-start-around-vet').click();
    await expect(page.getByTestId('tour-card')).toBeVisible();
    await page.getByTestId('tour-next').click();
    await expect(page.locator('.app-shell-drawer')).toBeVisible();
    await page.getByTestId('tour-skip').click();
    await expect(page.getByTestId('tour-card')).toHaveCount(0);
    await page.getByTestId('demo-guide-button').click();
    await page.getByTestId('tutorial-start-messages').click();
    await expect(page).toHaveURL(/\/portal\/demo-\d+\/messages/);
    const card = page.getByTestId('tour-card');
    await expect(card).toHaveAttribute('data-kind', 'do');
    await expectInViewport(page, 'tour-card');
    expect((await card.boundingBox())?.height).toBeLessThanOrEqual(60);
    await expectInViewport(page, 'new-message-button');
    await page.getByTestId('tour-fold').click();
    await expect(page.getByTestId('tour-next')).toBeVisible();
    await page.getByTestId('tour-skip').click();
    await expect(card).toHaveCount(0);
  });

  test('how the demo works is one page reached from the login and the help menu', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('how-demo-works-link').click();
    await expect(page.getByTestId('how-demo-works-page')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByTestId('how-start-demo').click();
    await expect(page.getByTestId('demo-start-page')).toBeVisible();
    await startDemo(page);
    await page.getByTestId('demo-guide-button').click();
    await page.getByTestId('guide-how').click();
    await expect(page.getByTestId('how-demo-works-page')).toBeVisible();
  });

  test('segmented controls and switches fit and change state on a phone', async ({ page }) => {
    await startDemo(page);
    await page.goto('/clinic/schedule');
    await expectInViewport(page, 'view-week-button');
    await page.getByTestId('view-week-button').click();
    await expect(page.getByTestId('view-week-button')).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/clinic/settings');
    const sunday = page
      .getByRole('switch')
      .or(page.locator('input[type="checkbox"].MuiSwitch-input'))
      .first();
    await expect(sunday).toBeVisible();
    const before = await sunday.isChecked();
    await sunday.click();
    await expect(sunday).toBeChecked({ checked: !before });
    await expectNoHorizontalOverflow(page);
  });
});
