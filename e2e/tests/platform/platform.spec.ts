import { uploadInSheet } from '../../fixtures/uploads.js';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { endDemo, sandboxSlug, startDemo, switchTo } from '../../fixtures/demo.js';
import { pet } from '../../fixtures/seed.js';
import {
  EVENT_TIMEOUT,
  expectPdf,
  freeSlot,
  getAs,
  invoicesFor,
  petIdByName,
  postAs,
  scenarioProgress,
  session,
  type Invoice,
} from '../../fixtures/platform.js';

test.afterEach(({ page }) => endDemo(page));

const VISIT_STEPS = ['visit.booked', 'visit.confirmed', 'visit.completed', 'visit.invoiced', 'visit.paid'];

async function openPatient(page: Page, name: string): Promise<void> {
  await page.goto('/clinic/patients');
  await page.getByTestId('patient-search-input').fill(name);
  await page
    .getByTestId('patient-link')
    .filter({ hasText: new RegExp(`^${name}$`) })
    .first()
    .click();
  await expect(page.getByTestId('patient-name')).toHaveText(name);
}

async function openGuide(page: Page, tutorial: string): Promise<void> {
  await page.getByTestId('demo-guide-button').click();
  await expect(page.getByTestId(`tutorial-${tutorial}`)).toBeVisible();
  await page.getByTestId(`tutorial-steps-${tutorial}`).click();
}

test.describe('platform: billing', () => {
  test('the owner sees the invoice history from billing on desktop and opens a paid invoice', async ({
    page,
  }) => {
    await startDemo(page);
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/invoices`);
    await expect(page.getByTestId('invoices-page')).toBeVisible();
    const rows = page.getByTestId('invoice-item');
    await expect(rows.first()).toBeVisible();
    expect(await rows.count()).toBeGreaterThan(1);
    await expect(page.locator('table')).toBeVisible();

    await page.goto(`/portal/${sandboxSlug(page)}/invoices?status=paid`);
    await expect(rows.first()).toBeVisible();
    const statuses = await rows.getByTestId('invoice-status').allTextContents();
    expect(new Set(statuses)).toEqual(new Set(['Paid']));

    await rows.first().click();
    await expect(page.getByTestId('invoice-detail-page')).toBeVisible();
    await expect(page.getByTestId('invoice-status')).toHaveText('Paid');
    await expect(page.getByTestId('invoice-line').first()).toBeVisible();
    await expect(page.getByTestId('pay-invoice-button')).toHaveCount(0);
  });

  test('the vet billing page draws the revenue chart from the real invoices', async ({ page }) => {
    await startDemo(page);
    const vet = await session(page);
    const summary = page.waitForResponse((r) => r.url().includes('/api/billing/summary') && r.ok());
    await page.goto('/clinic/billing');
    const body = (await (await summary).json()) as {
      totals: { outstandingCents: number | string }[];
      months: { issuedCents: number | string; paidCents: number | string }[];
    };
    const monthsWithRevenue = body.months.filter((m) => Number(m.issuedCents) > 0).length;
    expect(monthsWithRevenue, 'billing has issued invoices in the last six months').toBeGreaterThan(0);

    const chart = page.getByRole('img', { name: 'Issued and paid revenue per month' });
    await expect(chart).toBeVisible();
    const bars = chart.locator('.MuiBarElement-root');
    await expect(bars).toHaveCount(body.months.length * 2);
    const tallest = await bars.evaluateAll((drawn) =>
      Math.max(...drawn.map((bar) => bar.getBoundingClientRect().height)),
    );
    expect(tallest, 'the months with revenue draw a bar').toBeGreaterThan(20);
    const outstanding = body.totals.reduce((sum, t) => sum + Number(t.outstandingCents), 0);
    if (outstanding > 0) await expect(page.getByTestId('outstanding-total')).not.toHaveText(/^€0\.00$/);
    else await expect(page.getByTestId('outstanding-total')).toHaveText(/^€0\.00$/);
    await expect(page.getByTestId('invoice-row').first()).toBeVisible();

    const listed = await getAs(page, vet, '/api/billing/invoices?pageSize=1');
    expect(((await listed.json()) as { total: number }).total).toBeGreaterThan(0);
  });

  test('a completed visit becomes a draft the vet issues and the owner pays on desktop (simulated); the scenario ticks off', async ({
    page,
  }) => {
    await startDemo(page);
    const vet = await session(page);
    await switchTo(page, 'owner');
    const owner = await session(page);
    const petId = await petIdByName(page, owner, 'Biscuit');
    const booked = await postAs(page, owner, '/api/v1/appointments', {
      petId,
      vetUserId: vet.userId,
      startsAt: await freeSlot(page, owner, vet.userId),
      durationMinutes: 30,
      reason: 'Platform e2e check-up',
    });
    expect(booked.status()).toBe(201);
    const appointmentId = ((await booked.json()) as { id: string }).id;

    await switchTo(page, 'vet');
    await page.goto(`/clinic/appointments/${appointmentId}`);
    await page.getByTestId('confirm-button').click();
    await expect(page.getByTestId('appointment-status')).toHaveText('confirmed');
    await page.getByTestId('complete-button').click();
    await expect(page.getByTestId('appointment-error')).toContainText('Record what was done');
    expect(
      (
        await postAs(page, vet, `/api/v1/pets/${petId}/records`, {
          kind: 'note',
          occurredAt: new Date().toISOString(),
          data: { text: 'Examined, no findings.' },
        })
      ).status(),
    ).toBe(201);
    await page.getByTestId('complete-button').click();
    await expect(page.getByTestId('appointment-status')).toHaveText('completed');

    let draft: Invoice | undefined;
    await expect
      .poll(
        async () => {
          draft = (await invoicesFor(page, vet, petId)).find((i) => i.appointmentId === appointmentId);
          return draft?.status;
        },
        { message: 'billing drafts an invoice from the appointment.completed event', timeout: EVENT_TIMEOUT },
      )
      .toBe('draft');

    await page.getByTestId('tab-invoice').click();
    const invoice = page.getByTestId('appointment-invoice');
    await expect(invoice.getByTestId('invoice-status')).toHaveText('Draft', { timeout: 20_000 });
    await expect(invoice.getByTestId('invoice-line').first()).toBeVisible();
    await invoice.getByTestId('issue-invoice-button').click();
    await expect(invoice.getByTestId('invoice-status')).toHaveText('Issued');

    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/invoices/${draft?.id}`);
    await expect(page.getByTestId('invoice-status')).toHaveText('Due');
    await page.getByTestId('pay-invoice-button').click();
    await expect(page.getByTestId('pay-test-note')).toBeVisible();
    await page.getByTestId('card-number-input').fill('4242 4242 4242 4242');
    await page.getByTestId('card-expiry-input').fill('12/34');
    await page.getByTestId('card-cvc-input').fill('123');
    await page.getByTestId('card-name-input').fill('Susan Davis');
    await page.getByTestId('confirm-pay-button').click();
    await expect(page.getByTestId('confirm-pay-button')).toContainText('Processing payment');
    await expect(page.getByTestId('payment-done')).toContainText('Visa ending 4242');
    await page.getByTestId('back-to-invoice-button').click();
    await expect(page.getByTestId('invoice-status')).toHaveText('Paid');
    await expect(page.getByTestId('pay-invoice-button')).toHaveCount(0);

    const payer = await session(page);
    await expect
      .poll(
        async () => {
          const progress = await scenarioProgress(page, payer);
          return VISIT_STEPS.filter((step) => !progress[step]);
        },
        {
          message: 'the demo scenario reads the steps back from the api and billing',
          timeout: EVENT_TIMEOUT,
        },
      )
      .toEqual([]);
    await openGuide(page, 'visit');
    for (const index of VISIT_STEPS.keys())
      await expect(page.getByTestId(`tutorial-step-visit-${index}`)).toHaveAttribute('data-done', 'true');
    await expect(page.getByTestId('tutorial-progress-visit')).toHaveAccessibleName('Done');
  });
});

test.describe('platform: documents', () => {
  test('uploads a photo and a PDF to a patient and previews both', async ({ page }) => {
    await loginViaUi(page, 'annJames');
    await openPatient(page, pet('max').name);
    await page.getByTestId('tab-files').click();
    await page.getByTestId('upload-file-button').click();
    await uploadInSheet(page, ['fixtures/assets/rocky.png', 'fixtures/assets/referral-letter.pdf']);
    const tiles = page.getByTestId('file-tile').filter({ hasText: /rocky\.png|referral-letter\.pdf/ });
    await expect(tiles).toHaveCount(2, { timeout: 30_000 });
    await expect(page.getByTestId('upload-error')).toHaveCount(0);

    const image = tiles.and(page.locator('[data-kind="image"]'));
    await expect(image.locator('img')).toBeVisible();
    const preview = page.waitForResponse((r) => /\/files\/[^/]+\/preview$/.test(r.url()));
    await image.getByTestId('file-open').click();
    expect((await preview).headers()['content-type']).toMatch(/^image\//);
    const viewer = page.getByTestId('file-viewer');
    await expect(viewer.locator('img')).toBeVisible();
    expect(await viewer.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(
      0,
    );
    await page.getByTestId('viewer-close').click();

    const pdf = tiles.and(page.locator('[data-kind="pdf"]'));
    await pdf.getByTestId('file-open').click();
    await expect(viewer.locator('iframe')).toBeVisible();
    await expect(page.getByTestId('viewer-download')).not.toHaveAttribute('aria-disabled', 'true');
  });

  test('the visit report and the invoice download as real PDFs', async ({ page }) => {
    await startDemo(page);
    const vet = await session(page);
    const appointments = (await (await getAs(page, vet, '/api/v1/appointments?status=completed')).json()) as {
      id: string;
      petId: string;
      petName: string;
    }[];
    const visit = appointments.find((a) => a.petName === 'Biscuit');
    expect(visit, 'Biscuit has a completed visit').toBeDefined();
    const petId = visit?.petId ?? '';

    await page.goto(`/clinic/appointments/${visit?.id}`);
    const report = page.waitForResponse((r) => r.url().endsWith('/report.pdf'));
    await page.getByTestId('visit-report-button').click();
    await test.step('visit report PDF', async () => {
      const shown = await report;
      expect(shown.headers()['content-type']).toContain('application/pdf');
      await expectPdf(await getAs(page, vet, new URL(shown.url()).pathname));
    });
    await expect(page.getByTestId('file-viewer').locator('iframe')).toBeVisible();
    await page.getByTestId('viewer-close').click();

    const paid = (await invoicesFor(page, vet, petId)).find((i) => i.status === 'paid');
    expect(paid, 'Biscuit has a paid invoice').toBeDefined();
    await switchTo(page, 'owner');
    await page.goto(`/portal/${sandboxSlug(page)}/invoices/${paid?.id}`);
    const invoicePdf = page.waitForResponse((r) => /\/api\/documents\/invoices\/[^/]+\.pdf$/.test(r.url()));
    await page.getByTestId('invoice-pdf-button').click();
    await test.step('invoice PDF', async () => {
      const shown = await invoicePdf;
      expect(shown.headers()['content-type']).toContain('application/pdf');
      await expectPdf(await getAs(page, await session(page), new URL(shown.url()).pathname));
    });
    await expect(page.getByTestId('file-viewer').locator('iframe')).toBeVisible();
  });
});

async function openImport(page: Page): Promise<Locator> {
  await openPatient(page, 'Biscuit');
  await page.getByTestId('patient-actions-button').click();
  await page.getByTestId('import-records-button').click();
  return page.getByTestId('record-import-sheet');
}

async function expectLetterCandidates(sheet: Locator): Promise<void> {
  await sheet.getByTestId('read-document-button').click();
  await expect(sheet.getByTestId('import-candidate')).toHaveCount(6, { timeout: 30_000 });
  await expect(sheet.getByTestId('import-dropped')).toHaveText('1 entry skipped');
  await expect(sheet.getByTestId('import-candidates')).toContainText('DHPP');
  await expect(sheet.getByTestId('import-candidates')).toContainText('Otitis externa');
}

test.describe('platform: records import', () => {
  test('reads the referral letter, proposes grounded records and adds them; the scenario ticks off', async ({
    page,
  }) => {
    await startDemo(page);
    const sheet = await openImport(page);
    await expect(sheet.getByTestId('choose-import-file-button')).toBeVisible();
    await sheet.getByTestId('use-sample-letter-button').click();
    await expect(sheet.getByTestId('import-file-name')).toHaveText('referral-letter.pdf');
    await expectLetterCandidates(sheet);
    await sheet.getByTestId('add-selected-records-button').click();
    await expect(sheet).toBeHidden();

    await page.getByTestId('tab-records').click();
    await expect(page.getByTestId('patient-detail-page')).toContainText('Rabies');

    const vet = await session(page);
    await expect
      .poll(async () => (await scenarioProgress(page, vet))['import.added'], { timeout: EVENT_TIMEOUT })
      .toBe(true);
    await openGuide(page, 'ai-notes');
    await expect(page.getByTestId('tutorial-step-ai-notes-0')).toHaveAttribute('data-done', 'true');
    await expect(page.getByTestId('tutorial-step-ai-notes-1')).toHaveAttribute('data-done', 'true');
  });

  test('the web image serves the sample letter behind "Use the sample referral letter"', async ({ page }) => {
    await expectPdf(await page.request.get('/samples/referral-letter.pdf'));
  });
});
