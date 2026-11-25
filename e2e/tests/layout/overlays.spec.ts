import { expect, test, type Page } from '@playwright/test';
import { settle } from '../../fixtures/a11y.js';
import { contextFor } from '../../fixtures/auth.js';
import { CAMPAIGN_DRAFT_ID, mockCampaigns } from '../../fixtures/campaigns.js';
import { chooseRole, endDemo, sandboxSlug, startDemo, switchTo } from '../../fixtures/demo.js';
import { expectLayoutSound, wideFonts, widenFonts, type KnownLayoutIssue } from '../../fixtures/layout.js';

test.afterEach(({ page }) => endDemo(page));

const KNOWN: readonly KnownLayoutIssue[] = [];

test.beforeEach(async ({ context }) => {
  if (wideFonts(test.info())) await widenFonts(context);
});

async function ringArrived(page: Page): Promise<void> {
  await page
    .waitForFunction(
      () => {
        const ring = document.querySelector('.tour-spotlight')?.getBoundingClientRect();
        return !ring || (ring.left >= -1 && ring.top >= -1 && ring.right <= innerWidth + 1);
      },
      null,
      { timeout: 3000 },
    )
    .catch(() => undefined);
}

async function everyTourStep(page: Page, tour: string): Promise<void> {
  await expect(page.getByTestId('tour-card')).toBeVisible();
  const steps = await page.getByTestId('tour-dot').count();
  expect(steps, 'the tour has steps').toBeGreaterThan(1);
  for (let index = 0; index < steps; index++) {
    await expect(page.getByTestId('tour-dot').nth(index)).toHaveAttribute('aria-current', 'step');
    await ringArrived(page);
    await test.step(`${tour} step ${index + 1}`, () =>
      expectLayoutSound(page, `${tour}/step-${index + 1}`, KNOWN, test.info()));
    await page.getByTestId('tour-next').click();
  }
  await expect(page.getByTestId('tour-card')).toHaveCount(0);
}

test.describe('layout: overlays', () => {
  test('every step of the clinic tour', async ({ page }) => {
    await page.goto('/demo');
    await page.getByTestId('start-demo-button').click();
    await everyTourStep(page, 'vet-tour');
  });

  test('every step of the owner tour', async ({ page }) => {
    await startDemo(page);
    await chooseRole(page, 'owner');
    await everyTourStep(page, 'owner-tour');
  });

  test('every step of the demo admin tour', async ({ page }) => {
    await startDemo(page);
    await chooseRole(page, 'admin');
    await everyTourStep(page, 'demo-admin-tour');
  });

  test('the demo role menu', async ({ page }) => {
    await startDemo(page);
    await page.getByTestId('demo-switch-button').click();
    await expect(page.getByTestId('demo-role-admin')).toBeVisible();
    await expectLayoutSound(page, 'demo-role-menu', KNOWN, test.info());
    await page.keyboard.press('Escape');
  });

  test('the help menu, the scenarios panel and the events panel', async ({ page }) => {
    await startDemo(page);
    await page.getByTestId('scenarios-button').click();
    await expect(page.getByTestId('help-menu')).toBeVisible();
    await expectLayoutSound(page, 'help-menu', KNOWN, test.info());
    await page.getByTestId('help-scenarios').click();
    await expect(page.getByTestId('scenario-visit')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'scenarios-panel', KNOWN, test.info());
    await page.getByTestId('scenarios-close').click();
    await page.getByTestId('scenarios-button').click();
    await page.getByTestId('help-events').click();
    await expect(page.getByTestId('events-list')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'events-panel', KNOWN, test.info());
    await page.getByTestId('events-close').click();
  });

  test('the assistant chat list drawer, its row menu and the delete dialog', async ({ page }) => {
    await startDemo(page);
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/assistant`);
    await page.getByTestId('assistant-question-input').fill('How much should my pet eat?');
    await page.getByTestId('assistant-send-button').click();
    await expect(page.getByTestId('assistant-answer').first()).toBeVisible();
    await expect(page).toHaveURL(/\/assistant\/[^/?]+$/);
    const chats = page.getByTestId('assistant-history-button');
    if (await chats.isVisible()) {
      await chats.click();
      await expect(page.getByTestId('assistant-history-item').first()).toBeVisible();
      await settle(page);
      await expectLayoutSound(page, 'assistant-history-drawer', KNOWN, test.info());
    }
    await page.getByTestId('assistant-history-menu').first().click();
    await expect(page.getByTestId('assistant-delete-chat')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'assistant-history-menu', KNOWN, test.info());
    await page.getByTestId('assistant-delete-chat').click();
    await expect(page.getByTestId('confirm-dialog')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'assistant-delete-dialog', KNOWN, test.info());
    await page.getByTestId('cancel-button').click();
  });

  test('the campaign status filter, the send dialog and the cancel dialog', async ({ browser }) => {
    const context = await contextFor(browser, 'annJames');
    if (wideFonts(test.info())) await widenFonts(context);
    const page = await context.newPage();
    await mockCampaigns(page);
    await page.goto('/clinic/campaigns');
    await expect(page.getByTestId('campaign-row').first()).toBeVisible();
    await page.getByTestId('campaigns-status-filter').click();
    await expect(page.getByTestId('campaigns-status-filter-option').first()).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'campaigns-status-menu', KNOWN, test.info());
    await page.keyboard.press('Escape');
    await page.goto(`/clinic/campaigns/${CAMPAIGN_DRAFT_ID}/edit`);
    await expect(page.getByTestId('recipients-count')).toBeVisible();
    await page.getByTestId('send-mode-later').click();
    await expect(page.getByTestId('send-at-input')).toBeVisible();
    await page.getByTestId('send-campaign-button').click();
    await expect(page.getByTestId('confirm-dialog')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'campaign-send-dialog', KNOWN, test.info());
    await page.getByTestId('confirm-dialog').getByTestId('cancel-button').click();
    await expect(page.getByTestId('confirm-dialog')).toHaveCount(0);
    await page.getByTestId('cancel-campaign-button').click();
    await expect(page.getByTestId('confirm-dialog')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'campaign-cancel-dialog', KNOWN, test.info());
    await context.close();
  });
});
