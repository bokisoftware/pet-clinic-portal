import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { billingApi, type InvoiceDetail, type InvoiceSummary } from '../billing';
import { ApiError } from '../client';

const OWNER_INVOICES_KEY = ['owner-invoices'] as const;
const PAGE_SIZE = 100;

type BillingResult<T> = { data?: T; error?: unknown; response: Response };

function problemMessage(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  if ('detail' in error && typeof error.detail === 'string') return error.detail;
  if ('title' in error && typeof error.title === 'string') return error.title;
  return undefined;
}

function billingData<T>(result: BillingResult<T>): T {
  if (result.response.ok && result.data !== undefined) return result.data;
  const status = result.response.status;
  throw new ApiError(
    status,
    'BILLING',
    problemMessage(result.error) ?? `Request failed with status ${status}`,
  );
}

export function useOwnerInvoices(petId?: string) {
  return useQuery({
    queryKey: [...OWNER_INVOICES_KEY, 'list', petId ?? null],
    queryFn: async (): Promise<InvoiceSummary[]> => {
      const query = petId ? { petId, pageSize: PAGE_SIZE } : { pageSize: PAGE_SIZE };
      return billingData(await billingApi.GET('/api/billing/invoices', { params: { query } })).items;
    },
  });
}

export function useOwnerInvoice(invoiceId: string) {
  return useQuery({
    queryKey: [...OWNER_INVOICES_KEY, 'detail', invoiceId],
    queryFn: async (): Promise<InvoiceDetail> =>
      billingData(
        await billingApi.GET('/api/billing/invoices/{id}', { params: { path: { id: invoiceId } } }),
      ),
  });
}

export function usePayOwnerInvoice(invoiceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      billingData(
        await billingApi.POST('/api/billing/invoices/{id}/pay', {
          params: { path: { id: invoiceId } },
          body: { method: 'card' },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: OWNER_INVOICES_KEY }),
  });
}
