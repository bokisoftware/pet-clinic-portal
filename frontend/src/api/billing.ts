import createClient from 'openapi-fetch';
import type { components, paths } from './billing.generated';
import { authMiddleware } from './client';

export type InvoiceSummary = components['schemas']['InvoiceSummaryResponse'];
export type InvoiceDetail = components['schemas']['InvoiceDetailResponse'];
export type InvoiceStatus = components['schemas']['InvoiceStatus'];
export type InvoicePage = components['schemas']['InvoicePageResponse'];
export type PriceList = components['schemas']['PriceListResponse'];
export type PriceListItem = components['schemas']['PriceListItemDto'];
export type RevenueSummary = components['schemas']['RevenueSummary'];

export const billingApi = createClient<paths>({
  baseUrl: window.location.origin,
  credentials: 'same-origin',
  fetch: (request) => globalThis.fetch(request),
});
billingApi.use(authMiddleware);

export function formatCents(cents: number | string, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(cents) / 100);
}
