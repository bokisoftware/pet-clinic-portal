import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { billingApi, type InvoiceStatus } from '../billing';
import { unwrap } from '../client';

export const BILLING_KEY = ['billing'] as const;

export const BILLING_PAGE_SIZE = 50;

export function useClinicInvoices(status: InvoiceStatus | undefined, page: number) {
  return useQuery({
    queryKey: [...BILLING_KEY, 'invoices', { status, page }],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      unwrap(
        await billingApi.GET('/api/billing/invoices', {
          params: { query: { ...(status ? { status } : {}), page, pageSize: BILLING_PAGE_SIZE } },
        }),
      ),
  });
}

export function useRevenueSummary(from: string, to: string) {
  return useQuery({
    queryKey: [...BILLING_KEY, 'summary', from, to],
    queryFn: async () =>
      unwrap(await billingApi.GET('/api/billing/summary', { params: { query: { from, to } } })),
  });
}
