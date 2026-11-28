import { expect, test, type Page } from '@playwright/test';
import { settle } from '../../fixtures/a11y.js';
import { contextFor } from '../../fixtures/auth.js';
import { CAMPAIGN_DRAFT_ID, mockCampaigns } from '../../fixtures/campaigns.js';
import { chooseRole, endDemo, sandboxSlug, startDemo, switchTo } from '../../fixtures/demo.js';
import { clinic } from '../../fixtures/seed.js';
import { uploadInSheet } from '../../fixtures/uploads.js';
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
        const ring = document.querySelector('.tour-ring')?.getBoundingClientRect();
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

  test('the guide panel, with a walkthrough opened to its steps', async ({ page }) => {
    await startDemo(page);
    await page.getByTestId('demo-guide-button').click();
    await expect(page.getByTestId('tutorial-visit')).toBeVisible();
    await page.getByTestId('tutorial-steps-visit').click();
    await expect(page.getByTestId('tutorial-step-visit-0')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'guide-panel', KNOWN, test.info());
    await page.getByTestId('guide-close').click();
  });

  for (const tutorial of ['schedule', 'settings', 'ai-control'])
    test(`every step of the ${tutorial} walkthrough`, async ({ page }) => {
      await startDemo(page);
      await page.getByTestId('demo-guide-button').click();
      await page.getByTestId(`tutorial-start-${tutorial}`).click();
      await everyTourStep(page, `guide-${tutorial}`);
    });

  test('a walkthrough that crosses roles: the task card', async ({ page }) => {
    await startDemo(page);
    await page.getByTestId('demo-guide-button').click();
    await page.getByTestId('tutorial-start-messages').click();
    await expect(page).toHaveURL(/\/portal\/demo-\d+\/messages/);
    await expect(page.getByTestId('tour-card')).toHaveAttribute('data-kind', 'do');
    await settle(page);
    await expectLayoutSound(page, 'guide-task-card', KNOWN, test.info());
    await expect(page.getByTestId('tour-next')).toBeVisible();
    await page.getByTestId('tour-skip').click();
  });

  test('the side menu collapsed to icons, and a weak password under its field', async ({ page }) => {
    await page.goto('/signup');
    await page.getByTestId('signup-password-input').fill('aaaaaaaaaa');
    await expect(page.getByTestId('signup-password-input-strength')).toHaveAttribute('data-score', '0');
    await page.getByTestId('signup-button').click();
    await expect(page.getByText(/Too easy to guess/)).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'signup-weak-password', KNOWN, test.info());
    await startDemo(page);
    const collapse = page.getByTestId('nav-collapse-button');
    if (await collapse.isVisible()) {
      await collapse.click();
      await expect(page.locator('.app-shell.rail')).toBeVisible();
      await settle(page);
      await expectLayoutSound(page, 'nav-rail', KNOWN, test.info());
      await page.reload();
      await expect(page.locator('.app-shell.rail')).toBeVisible();
      await collapse.click();
      await expect(page.locator('.app-shell.rail')).toHaveCount(0);
    }
  });

  test('the AI mark and its explanation, the AI switches and the look of the app', async ({ page }) => {
    await startDemo(page);
    await page.goto('/clinic/patients');
    await page.locator('a[href*="/clinic/patients/"]').first().click();
    await expect(page.getByTestId('patient-detail-page')).toBeVisible();
    await page.getByTestId('ai-badge').first().click();
    await expect(page.getByTestId('ai-badge-tip')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'ai-badge-tip', KNOWN, test.info());
    await page.getByTestId('ai-badge-settings').click();
    await expect(page.getByTestId('ai-settings-section')).toBeVisible();
    await page.getByTestId('settings-tab-appearance').click();
    await expect(page.getByTestId('theme-section')).toBeVisible();
    await page.getByTestId('theme-mode-dark').click();
    await page.getByTestId('theme-accent-violet').click();
    await settle(page);
    await expectLayoutSound(page, 'settings-dark-violet', KNOWN, test.info());
  });

  test('the upload sheet empty and refused, and the patient edit form', async ({ page }) => {
    await startDemo(page);
    await page.goto('/clinic/patients');
    await page.locator('a[href*="/clinic/patients/"]').first().click();
    await page.getByTestId('tab-about').click();
    await page.getByTestId('edit-pet-button').click();
    await expect(page.getByTestId('patient-edit-dialog')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'patient-edit-dialog', KNOWN, test.info());
    await page.getByTestId('cancel-button').click();
    await page.getByTestId('tab-files').click();
    await page.getByTestId('upload-file-button').click();
    await expect(page.getByTestId('upload-sheet')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'upload-sheet', KNOWN, test.info());
    await uploadInSheet(page, 'fixtures/assets/referral-letter.pdf');
    await expect(page.getByTestId('demo-upload-refused')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'upload-sheet-refused', KNOWN, test.info());
  });

  test('analytics for a custom range, with the calendar open', async ({ page }) => {
    await startDemo(page);
    await switchTo(page, 'admin');
    await page.goto('/admin/analytics?period=custom&from=2026-01-01&to=2026-01-31');
    await expect(page.getByTestId('analytics-dates')).toBeVisible();
    await expect(page.getByTestId('analytics-kpis')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'analytics-custom', KNOWN, test.info());
    await page.getByTestId('analytics-dates').getByRole('button').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'analytics-calendar', KNOWN, test.info());
    await page.keyboard.press('Escape');
  });

  test('the calendar menu, the move dialog and a message menu', async ({ page }) => {
    await startDemo(page);
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/appointments`);
    await page.getByTestId('appointment-link').first().click();
    await page.getByTestId('add-to-calendar-button').first().click();
    await expect(page.getByTestId('add-to-calendar-menu')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'add-to-calendar-menu', KNOWN, test.info());
    await page.keyboard.press('Escape');
    await page.getByTestId('visit-move').click();
    await expect(page.getByTestId('slot-item').first()).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'reschedule-dialog', KNOWN, test.info());
    await page.getByTestId('cancel-button').click();
    await page.goto(`/portal/${sandboxSlug(page)}/messages`);
    await page.locator('a[href*="/messages/"]').first().click();
    await page.getByTestId('reply-input').fill('Thank you.');
    await page.getByTestId('send-reply-button').click();
    await page.getByTestId('message-actions-button').last().click();
    await expect(page.getByTestId('edit-message')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'message-menu', KNOWN, test.info());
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

  test('the add vet form, the email form, and the owner appointment page with its cancel dialog', async ({
    browser,
  }) => {
    const vet = await contextFor(browser, 'annJames');
    if (wideFonts(test.info())) await widenFonts(vet);
    const page = await vet.newPage();
    await page.goto('/clinic/settings?tab=team');
    await page.getByTestId('add-vet-button').click();
    await expect(page.getByTestId('staff-invite-note')).toBeVisible();
    await page.getByTestId('staff-specialties-input').click();
    await expect(page.getByRole('option').first()).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'staff-form-specialties', KNOWN, test.info());
    await page.keyboard.press('Escape');
    await page.goto('/clinic/settings?tab=account');
    await page.getByTestId('change-email-button').click();
    await expect(page.getByTestId('new-email-input')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'email-change-sheet', KNOWN, test.info());
    await vet.close();

    const owner = await contextFor(browser, 'miaWalker');
    if (wideFonts(test.info())) await widenFonts(owner);
    const mine = await owner.newPage();
    await mine.goto(`/portal/${clinic('northPaws').slug}/appointments`);
    await mine.getByTestId('appointment-link').first().click();
    await expect(mine.getByTestId('owner-appointment-page')).toBeVisible();
    await expect(mine.getByTestId('visit-when')).toBeVisible();
    await settle(mine);
    await expectLayoutSound(mine, 'owner-appointment', KNOWN, test.info());
    const cancel = mine.getByTestId('visit-cancel');
    if (await cancel.count()) {
      await cancel.click();
      await expect(mine.getByTestId('confirm-dialog')).toBeVisible();
      await settle(mine);
      await expectLayoutSound(mine, 'owner-appointment-cancel', KNOWN, test.info());
      await mine.getByTestId('cancel-button').click();
    }
    await owner.close();
  });

  test('the payment page: card errors, and the receipt', async ({ page }) => {
    const invoice = {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      number: 'NP-2026-000042',
      status: 'issued',
      clinicId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      clinicName: 'North Paws Veterinary Clinic',
      petId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      petName: 'Max',
      ownerUserId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      appointmentId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
      followUpOfInvoiceId: null,
      serviceDate: '2026-05-02',
      totalCents: 8500,
      currency: 'EUR',
      createdAt: '2026-05-02T10:00:00.000Z',
      issuedAt: '2026-05-02T10:00:00.000Z',
      paidAt: null,
      voidedAt: null,
      lines: [
        {
          id: 'b1',
          code: null,
          description: 'Dental cleaning under sedation',
          quantity: 1,
          unitPriceCents: 7000,
          totalCents: 7000,
        },
        {
          id: 'b2',
          code: null,
          description: 'Chlorhexidine gel',
          quantity: 3,
          unitPriceCents: 500,
          totalCents: 1500,
        },
      ],
      payment: null,
    };
    await page.route(`**/api/billing/invoices/${invoice.id}`, (route) => route.fulfill({ json: invoice }));
    await page.route(`**/api/billing/invoices/${invoice.id}/pay`, (route) =>
      route.fulfill({ json: { ...invoice, status: 'paid', paidAt: '2026-05-03T09:00:00.000Z' } }),
    );
    await startDemo(page);
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/invoices/${invoice.id}/pay`);
    await expect(page.getByTestId('card-form')).toBeVisible();
    await page.getByTestId('confirm-pay-button').click();
    await settle(page);
    await expectLayoutSound(page, 'pay-invoice-errors', KNOWN, test.info());
    await page.getByTestId('use-test-card-button').click();
    await page.getByTestId('confirm-pay-button').click();
    await expect(page.getByTestId('payment-done')).toBeVisible();
    await settle(page);
    await expectLayoutSound(page, 'payment-done', KNOWN, test.info());
  });
});
