import { expect, test } from '@playwright/test';
import { endDemo, startDemo } from '../../fixtures/demo.js';
import { expectLayoutSound, wideFonts, widenFonts, type KnownLayoutIssue } from '../../fixtures/layout.js';

test.afterEach(({ page }) => endDemo(page));

const KNOWN: readonly KnownLayoutIssue[] = [];

test.beforeEach(async ({ context }) => {
  if (wideFonts(test.info())) await widenFonts(context);
});

test.describe('layout: phone', () => {
  test('the menu drawer', async ({ page }) => {
    await startDemo(page);
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.getByTestId('logout-button')).toBeVisible();
    await expectLayoutSound(page, 'phone-drawer', KNOWN, test.info());
  });
});
