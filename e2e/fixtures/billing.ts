import type { Page } from '@playwright/test'

const INVOICE_ID = '0a000000-0000-4000-8000-0000000000b1'
const UUID = '0a000000-0000-4000-8000-0000000000c1'

const summary = {
  number: 'RS1-2026-000015',
  status: 'issued',
  clinicId: UUID,
  clinicName: 'Riverside Vets',
  petId: UUID,
  petName: 'Biscuit',
  appointmentId: UUID,
  followUpOfInvoiceId: null,
  totalCents: 12_345,
  currency: 'EUR',
  issuedAt: '2026-10-30T10:00:00Z',
  paidAt: null,
  createdAt: '2026-10-29T10:00:00Z',
}

const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'].map((month, index) => ({
  month,
  currency: 'EUR',
  issuedCents: [20_000, 30_000, 25_000, 10_000, 30_000, 1_000][index],
  paidCents: [90_000, 28_000, 24_000, 30_000, 500, 0][index],
  issuedCount: 3,
}))

export async function mockBilling(page: Page): Promise<void> {
  await page.route('**/api/billing/summary**', (route) =>
    route.fulfill({
      json: {
        from: '2026-06-01',
        to: '2026-11-30',
        totals: [{ currency: 'EUR', issuedCents: 116_000, paidCents: 172_500, outstandingCents: 9_000 }],
        countsByStatus: { draft: 1, issued: 2, paid: 10, void: 0 },
        months,
      },
    }),
  )
  await page.route(/\/api\/billing\/invoices\?/, (route) =>
    route.fulfill({
      json: {
        items: Array.from({ length: 6 }, (_, index) => ({
          ...summary,
          id: `0a000000-0000-4000-8000-00000000000${index}`,
          number: `RS1-2026-00001${index}`,
        })).concat([{ ...summary, id: INVOICE_ID }]),
        total: 7,
        page: 1,
        pageSize: 20,
      },
    }),
  )
  await page.route(/\/api\/billing\/invoices\/[0-9a-f-]{36}$/, (route) =>
    route.fulfill({
      json: {
        ...summary,
        id: new URL(route.request().url()).pathname.split('/').pop(),
        ownerUserId: UUID,
        serviceDate: '2026-10-29',
        voidedAt: null,
        payment: null,
        lines: [
          {
            id: UUID,
            code: 'CONSULT',
            description: 'Consultation and full clinical examination',
            quantity: 1,
            unitPriceCents: 4_500,
            totalCents: 4_500,
          },
          {
            id: INVOICE_ID,
            code: 'LAB',
            description: 'Blood panel',
            quantity: 2,
            unitPriceCents: 3_922,
            totalCents: 7_845,
          },
        ],
      },
    }),
  )
}

export const MOCK_INVOICE_ID = INVOICE_ID
