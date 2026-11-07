import { Type, type Static } from '@sinclair/typebox';
import { ServiceHttp, type ServiceClientOptions } from './http.js';

export const InvoicePage = Type.Object({
  items: Type.Array(
    Type.Object({
      number: Type.String(),
      status: Type.String(),
      totalCents: Type.Union([Type.Number(), Type.String()]),
      currency: Type.String(),
      issuedAt: Type.Union([Type.String(), Type.Null()]),
      paidAt: Type.Union([Type.String(), Type.Null()]),
      createdAt: Type.String(),
    }),
  ),
});

export type InvoiceFact = {
  number: string;
  status: string;
  total: string;
  issuedAt: string | null;
  paidAt: string | null;
};

export const RevenueSummary = Type.Object({
  totals: Type.Array(
    Type.Object({
      currency: Type.String(),
      issuedCents: Type.Union([Type.Number(), Type.String()]),
      paidCents: Type.Union([Type.Number(), Type.String()]),
      outstandingCents: Type.Union([Type.Number(), Type.String()]),
    }),
  ),
  countsByStatus: Type.Object({
    draft: Type.Integer(),
    issued: Type.Integer(),
    paid: Type.Integer(),
    void: Type.Integer(),
  }),
});

export type RevenueFacts = {
  currency: string | null;
  issuedCents: number;
  outstandingCents: number;
  drafts: number;
};

export interface InvoiceSource {
  recentForPet(petId: string): Promise<InvoiceFact[]>;
  summary(clinicId: string, from: string, to: string): Promise<RevenueFacts | null>;
}

export const NO_INVOICES: InvoiceSource = { recentForPet: async () => [], summary: async () => null };

export function toRevenueFacts(body: Static<typeof RevenueSummary>): RevenueFacts {
  const total = body.totals[0];
  return {
    currency: total?.currency ?? null,
    issuedCents: Number(total?.issuedCents ?? 0),
    outstandingCents: Number(total?.outstandingCents ?? 0),
    drafts: body.countsByStatus.draft,
  };
}

export function formatAmount(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
}

export function toInvoiceFacts(page: Static<typeof InvoicePage>): InvoiceFact[] {
  return page.items
    .filter((invoice) => invoice.status !== 'draft' && invoice.status !== 'void')
    .map((invoice) => ({
      number: invoice.number,
      status: invoice.status,
      total: formatAmount(Number(invoice.totalCents), invoice.currency),
      issuedAt: invoice.issuedAt,
      paidAt: invoice.paidAt,
    }));
}

const BILLING_TIMEOUT_MS = 3000;
const PET_INVOICES_SHOWN = 10;

export class BillingHttpClient implements InvoiceSource {
  private readonly http: ServiceHttp;

  constructor(options: ServiceClientOptions) {
    this.http = new ServiceHttp(options, BILLING_TIMEOUT_MS);
  }

  async summary(clinicId: string, from: string, to: string): Promise<RevenueFacts | null> {
    const query = new URLSearchParams({ clinicId, from, to });
    const body = await this.http.getChecked(`/api/billing/summary?${query.toString()}`, RevenueSummary);
    return body ? toRevenueFacts(body) : null;
  }

  async recentForPet(petId: string): Promise<InvoiceFact[]> {
    const query = new URLSearchParams({ petId, pageSize: String(PET_INVOICES_SHOWN) });
    const body = await this.http.getChecked(`/api/billing/invoices?${query.toString()}`, InvoicePage);
    return body ? toInvoiceFacts(body) : [];
  }
}
