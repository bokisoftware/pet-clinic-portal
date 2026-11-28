import { expect, test, type Locator, type Page } from '@playwright/test';
import { settle } from '../../fixtures/a11y.js';
import { endDemo, sandboxSlug, startDemo, switchTo } from '../../fixtures/demo.js';

test.afterEach(({ page }) => endDemo(page));

const FIXED_NOW = new Date('2026-06-15T10:00:00Z');

function noonTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12));
}

async function freezeMotion(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
}

function masks(page: Page, testIds: string[]): Locator[] {
  return testIds.map((id) => page.getByTestId(id));
}

const PUBLIC = [
  { name: 'login', path: '/login', ready: 'clinic-login-page' },
  { name: 'demo-start', path: '/demo', ready: 'demo-start-page' },
  { name: 'how-it-works', path: '/demo/how-it-works', ready: 'how-demo-works-page' },
  { name: 'privacy', path: '/privacy', ready: 'privacy-page' },
];

test.describe('visual: public pages', () => {
  for (const target of PUBLIC)
    test(target.name, async ({ page }) => {
      await page.clock.setFixedTime(FIXED_NOW);
      await freezeMotion(page);
      await page.goto(target.path);
      await expect(page.getByTestId(target.ready)).toBeVisible();
      await settle(page);
      await expect(page).toHaveScreenshot(`${target.name}.png`, { fullPage: true });
    });
});

const SANDBOX_MASKS = ['demo-ai-left', 'shell-footer', 'shell-user-name'];

test.describe('visual: demo sandbox', () => {
  test('vet patient page and owner home', async ({ page }) => {
    await page.clock.setFixedTime(noonTodayUtc());
    await freezeMotion(page);
    await startDemo(page);
    const shared = () => [...masks(page, SANDBOX_MASKS), page.locator('.shell-brand')];

    await page.goto('/clinic/patients');
    await page.getByTestId('patient-item').filter({ hasText: 'Biscuit' }).getByTestId('patient-link').click();
    await expect(page.getByTestId('patient-name')).toHaveText('Biscuit');
    await settle(page);
    await expect(page).toHaveScreenshot('vet-patient.png', {
      mask: [...shared(), page.getByTestId('patient-header').locator('.facts')],
    });

    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/home`);
    await expect(page.getByTestId('home-appointment-item').first()).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('owner-home.png', {
      mask: [
        ...shared(),
        page.getByTestId('home-appointment-item').locator('.date, .meta'),
        page.getByTestId('home-due').locator('.date'),
      ],
    });
  });
});
