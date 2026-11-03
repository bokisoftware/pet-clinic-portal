import { expect, test, type Page } from '@playwright/test';
import { expectNoBlockingViolations, settle, type KnownViolation } from '../../fixtures/a11y.js';
import { contextFor } from '../../fixtures/auth.js';
import { mockCampaigns, mockMailbox } from '../../fixtures/campaigns.js';
import { endDemo, sandboxSlug, startDemo, switchTo } from '../../fixtures/demo.js';
import {
  ADMIN,
  MAIL,
  MANAGER,
  OWNER,
  PUBLIC,
  VET,
  northPaws,
  type PortalPage,
} from '../../fixtures/pages.js';

test.afterEach(({ page }) => endDemo(page));

const KNOWN: readonly KnownViolation[] = [];

async function audit(page: Page, target: PortalPage): Promise<void> {
  await page.goto(target.path);
  await expect(page.getByTestId(target.ready).first()).toBeVisible();
  await settle(page);
  await expectNoBlockingViolations(page, target.key, KNOWN, test.info());
}

test.describe('accessibility: public and demo entry pages', () => {
  for (const target of PUBLIC) test(target.key, ({ page }) => audit(page, target));
});

test.describe('accessibility: owner portal', () => {
  for (const target of OWNER)
    test(target.key, async ({ browser }) => {
      const context = await contextFor(browser, 'miaWalker');
      const page = await context.newPage();
      await audit(page, { ...target, path: `/portal/${northPaws}/${target.path}` });
      await context.close();
    });
});

test.describe('accessibility: vet portal', () => {
  for (const target of VET)
    test(target.key, async ({ browser }) => {
      const context = await contextFor(browser, 'benCarter');
      const page = await context.newPage();
      await audit(page, target);
      await context.close();
    });
});

test.describe('accessibility: campaigns of a clinic manager', () => {
  for (const target of MANAGER)
    test(target.key, async ({ browser }) => {
      const context = await contextFor(browser, 'anaNovak');
      const page = await context.newPage();
      await mockCampaigns(page);
      await audit(page, target);
      await context.close();
    });
});

test.describe('accessibility: mail', () => {
  for (const target of MAIL)
    test(target.key, async ({ browser }) => {
      const context = await contextFor(browser, 'miaWalker');
      const page = await context.newPage();
      await mockMailbox(page);
      await audit(page, target);
      await context.close();
    });
});

test.describe('accessibility: admin portal', () => {
  for (const target of ADMIN)
    test(target.key, async ({ browser }) => {
      const context = await contextFor(browser, 'admin');
      const page = await context.newPage();
      await mockCampaigns(page);
      await audit(page, target);
      await context.close();
    });
});

test.describe('accessibility: demo sandbox', () => {
  test('demo/vet-today, demo/scenarios and demo/owner-home', async ({ page }) => {
    await startDemo(page);
    await audit(page, { key: 'demo/vet-today', path: '/clinic/today', ready: 'demo-banner' });

    await page.getByTestId('scenarios-button').click();
    await page.getByTestId('help-scenarios').click();
    await expect(page.getByTestId('scenario-visit')).toBeVisible();
    await expect(page.getByTestId('help-how')).toBeHidden();
    await settle(page);
    await expectNoBlockingViolations(page, 'demo/scenarios', KNOWN, test.info());
    await page.getByTestId('scenarios-close').click();

    await switchTo(page, 'owner');
    await audit(page, {
      key: 'demo/owner-home',
      path: `/portal/${sandboxSlug(page)}/home`,
      ready: 'home-page',
    });
  });
});
