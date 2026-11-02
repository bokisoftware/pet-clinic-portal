import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { billingApi, type InvoiceDetail, type InvoiceSummary } from '../billing';
import { unwrap } from '../client';
import { BILLING_KEY } from './useClinicBilling';

export const INVOICES_KEY = [...BILLING_KEY, 'invoices'] as const;

const PAGE_SIZE = 100;

export function usePetInvoices(petId: string | undefined) {
  return useQuery({
    queryKey: [...INVOICES_KEY, 'pet', petId],
    enabled: petId !== undefined && petId !== '',
    queryFn: async (): Promise<InvoiceSummary[]> => {
      const items: InvoiceSummary[] = [];
      for (let page = 1; ; page += 1) {
        const result = unwrap(
          await billingApi.GET('/api/billing/invoices', {
            params: { query: { petId: petId ?? '', page, pageSize: PAGE_SIZE } },
          }),
        );
        items.push(...result.items);
        if (items.length >= Number(result.total) || result.items.length === 0) return items;
      }
    },
  });
}

export function useInvoice(invoiceId: string | null) {
  return useQuery({
    queryKey: [...INVOICES_KEY, 'detail', invoiceId],
    enabled: invoiceId !== null,
    queryFn: async (): Promise<InvoiceDetail> =>
      unwrap(
        await billingApi.GET('/api/billing/invoices/{id}', { params: { path: { id: invoiceId ?? '' } } }),
      ),
  });
}

function useInvoiceCommand<TVars>(command: (vars: TVars) => Promise<InvoiceDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: command,
    onSuccess: (invoice) => {
      queryClient.setQueryData([...INVOICES_KEY, 'detail', invoice.id], invoice);
      return queryClient.invalidateQueries({ queryKey: BILLING_KEY });
    },
  });
}

export function useIssueInvoice() {
  return useInvoiceCommand(async (invoiceId: string) =>
    unwrap(
      await billingApi.POST('/api/billing/invoices/{id}/issue', { params: { path: { id: invoiceId } } }),
    ),
  );
}

export function useVoidInvoice() {
  return useInvoiceCommand(async (invoiceId: string) =>
    unwrap(await billingApi.POST('/api/billing/invoices/{id}/void', { params: { path: { id: invoiceId } } })),
  );
}

export function useAddInvoiceLine() {
  return useInvoiceCommand(
    async ({ invoiceId, code, quantity }: { invoiceId: string; code: string; quantity: number }) =>
      unwrap(
        await billingApi.POST('/api/billing/invoices/{id}/lines', {
          params: { path: { id: invoiceId } },
          body: { code, quantity, description: null, unitPriceCents: null },
        }),
      ),
  );
}

export function useRemoveInvoiceLine() {
  return useInvoiceCommand(async ({ invoiceId, lineId }: { invoiceId: string; lineId: string }) =>
    unwrap(
      await billingApi.DELETE('/api/billing/invoices/{id}/lines/{lineId}', {
        params: { path: { id: invoiceId, lineId } },
      }),
    ),
  );
}
