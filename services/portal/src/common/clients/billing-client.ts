import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { errorMessage } from '../http/errors.js';
import { getChecked } from './insights-client.js';
import type { WarnLogger } from '../observability/logger.js';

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

export type BillingLogger = WarnLogger;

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

export class BillingHttpClient implements InvoiceSource {
  constructor(
    private readonly baseUrl: string,
    private readonly serviceToken: () => string,
    private readonly log: BillingLogger,
    private readonly timeoutMs = 3000,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async summary(clinicId: string, from: string, to: string): Promise<RevenueFacts | null> {
    const query = new URLSearchParams({ clinicId, from, to });
    const body = await getChecked(
      `${this.baseUrl.replace(/\/$/, '')}/api/billing/summary?${query.toString()}`,
      RevenueSummary,
      this.serviceToken(),
      this.log,
      this.timeoutMs,
      this.fetchFn,
    );
    return body ? toRevenueFacts(body) : null;
  }

  async recentForPet(petId: string): Promise<InvoiceFact[]> {
    const url = `${this.baseUrl.replace(/\/$/, '')}/api/billing/invoices?petId=${encodeURIComponent(petId)}&pageSize=10`;
    try {
      const response = await this.fetchFn(url, {
        headers: { authorization: `Bearer ${this.serviceToken()}` },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!response.ok) {
        this.log.warn({ status: response.status, petId }, 'billing answered with an error');
        return [];
      }
      const body: unknown = await response.json();
      if (!Value.Check(InvoicePage, body)) {
        this.log.warn({ petId }, 'billing sent an unexpected invoice page');
        return [];
      }
      return toInvoiceFacts(body);
    } catch (error) {
      this.log.warn({ err: errorMessage(error), petId }, 'billing unreachable');
      return [];
    }
  }
}
