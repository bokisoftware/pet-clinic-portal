import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { billingApi, type PriceListItem } from '../billing';
import { unwrap } from '../client';
import { BILLING_KEY } from './useClinicBilling';

export const PRICE_LIST_KEY = [...BILLING_KEY, 'price-list'] as const;

export function usePriceList(enabled = true) {
  return useQuery({
    queryKey: PRICE_LIST_KEY,
    enabled,
    queryFn: async () => unwrap(await billingApi.GET('/api/billing/price-list')),
  });
}

export function useReplacePriceList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (items: PriceListItem[]) =>
      unwrap(await billingApi.PUT('/api/billing/price-list', { body: { items } })),
    onSuccess: (list) => queryClient.setQueryData(PRICE_LIST_KEY, list),
  });
}
