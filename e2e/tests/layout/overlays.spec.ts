import { expect, test, type Page } from '@playwright/test';
import { settle } from '../../fixtures/a11y.js';
import { endDemo, sandboxSlug, startDemo, switchTo } from '../../fixtures/demo.js';
import { expectLayoutSound, wideFonts, widenFonts, type KnownLayoutIssue } from '../../fixtures/layout.js';

test.afterEach(({ page }) => endDemo(page));

const KNOWN: readonly KnownLayoutIssue[] = [];

test.beforeEach(async ({ context }) => {
  if (wideFonts(test.info())) await widenFonts(context);
});

async function everyTourStep(page: Page, tour: string): Promise<void> {
  await expect(page.getByTestId('tour-card')).toBeVisible();
  const steps = await page.getByTestId('tour-dot').count();
  expect(steps, 'the tour has steps').toBeGreaterThan(1);
  for (let index = 0; index < steps; index++) {
    await expect(page.getByTestId('tour-dot').nth(index)).toHaveAttribute('aria-current', 'step');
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
    await page.getByTestId('demo-switch-button').click();
    await expect(page).toHaveURL(/\/portal\/demo-\d+\/home/);
    await everyTourStep(page, 'owner-tour');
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
});
