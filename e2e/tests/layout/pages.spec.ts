import { expect, test, type Browser, type Page } from '@playwright/test';
import { settle } from '../../fixtures/a11y.js';
import { contextFor } from '../../fixtures/auth.js';
import { mockCampaigns, mockMailbox } from '../../fixtures/campaigns.js';
import { endDemo, sandboxSlug, startDemo, switchTo } from '../../fixtures/demo.js';
import { expectLayoutSound, wideFonts, widenFonts, type KnownLayoutIssue } from '../../fixtures/layout.js';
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

const KNOWN: readonly KnownLayoutIssue[] = [];

test.beforeEach(async ({ context }) => {
  if (wideFonts(test.info())) await widenFonts(context);
});

async function pageAs(browser: Browser, userKey: Parameters<typeof contextFor>[1]): Promise<Page> {
  const context = await contextFor(browser, userKey);
  if (wideFonts(test.info())) await widenFonts(context);
  return context.newPage();
}

async function check(page: Page, target: PortalPage): Promise<void> {
  await page.goto(target.path);
  await expect(page.getByTestId(target.ready).first()).toBeVisible();
  await settle(page);
  await expectLayoutSound(page, target.key, KNOWN, test.info());
}

test.describe('layout: public and demo entry pages', () => {
  for (const target of PUBLIC) test(target.key, ({ page }) => check(page, target));
});

test.describe('layout: owner portal', () => {
  for (const target of OWNER)
    test(target.key, async ({ browser }) => {
      const page = await pageAs(browser, 'miaWalker');
      await check(page, { ...target, path: `/portal/${northPaws}/${target.path}` });
      await page.context().close();
    });
});

test.describe('layout: vet portal', () => {
  for (const target of VET)
    test(target.key, async ({ browser }) => {
      const page = await pageAs(browser, 'benCarter');
      await check(page, target);
      await page.context().close();
    });
});

test.describe('layout: campaigns of a clinic manager', () => {
  for (const target of MANAGER)
    test(target.key, async ({ browser }) => {
      const page = await pageAs(browser, 'anaNovak');
      await mockCampaigns(page);
      await check(page, target);
      await page.context().close();
    });
});

test.describe('layout: mail', () => {
  for (const target of MAIL)
    test(target.key, async ({ browser }) => {
      const page = await pageAs(browser, 'miaWalker');
      await mockMailbox(page);
      await check(page, target);
      await page.context().close();
    });
});

test.describe('layout: admin portal', () => {
  for (const target of ADMIN)
    test(target.key, async ({ browser }) => {
      const page = await pageAs(browser, 'admin');
      await mockCampaigns(page);
      await check(page, target);
      await page.context().close();
    });

  test('admin/analytics with a chart as a table and a finding selected', async ({ browser }) => {
    const page = await pageAs(browser, 'admin');
    await check(page, {
      key: 'admin/analytics-90d',
      path: '/admin/analytics?period=90d',
      ready: 'analytics-kpis',
    });
    await page.getByTestId('analytics-finding').first().click();
    await page.getByTestId('chart-appointments_by_week-table-toggle').click();
    await expect(page.getByTestId('chart-appointments_by_week-table')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'admin/analytics-table', KNOWN, test.info());
    await page.context().close();
  });
});

test.describe('layout: demo sandbox', () => {
  test('every clinic page of a sandbox', async ({ page }) => {
    await startDemo(page);
    for (const target of VET.filter((t) => !t.path.includes('/patients/')))
      await test.step(target.key, () => check(page, { ...target, key: `demo/${target.key}` }));
    await page.goto('/clinic/patients');
    await page.locator('a[href*="/clinic/patients/"]').first().click();
    await expect(page.getByTestId('patient-detail-page')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'demo/vet/patient', KNOWN, test.info());
  });

  test('campaigns and mail of a sandbox', async ({ page }) => {
    await mockCampaigns(page);
    await mockMailbox(page);
    await startDemo(page);
    for (const target of [...MANAGER, ...MAIL])
      await test.step(target.key, () => check(page, { ...target, key: `demo/${target.key}` }));
  });

  test('every owner page of a sandbox', async ({ page }) => {
    await startDemo(page);
    await switchTo(page, 'owner');
    const slug = sandboxSlug(page);
    for (const target of OWNER.filter((t) => !t.path.startsWith('pets/')))
      await test.step(target.key, () =>
        check(page, { ...target, key: `demo/${target.key}`, path: `/portal/${slug}/${target.path}` }),
      );
    await page.goto(`/portal/${slug}/pets`);
    await page.locator('a[href*="/pets/"]').first().click();
    await expect(page.getByTestId('pet-detail-name')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'demo/owner/pet', KNOWN, test.info());
  });
});
