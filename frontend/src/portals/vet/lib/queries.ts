import type { AppointmentRisk } from '../../../api/generated/insights';
import { queryOptions, type QueryFunctionContext } from '@tanstack/react-query';
import { listAppointmentRisksOptions } from '../../../api/generated/insights/@tanstack/react-query.gen';
import { listInvoices, type InvoiceSummaryResponse } from '../../../api/generated/billing';
import { listInvoicesQueryKey } from '../../../api/generated/billing/@tanstack/react-query.gen';

const PET_INVOICES_PAGE = 100;

function toRiskMap(risks: AppointmentRisk[]): Map<string, AppointmentRisk> {
  return new Map(risks.map((risk) => [risk.appointmentId, risk]));
}

export function appointmentRisksQuery(appointmentIds: string[]) {
  const ids = [...new Set(appointmentIds)].sort();
  return queryOptions({
    ...listAppointmentRisksOptions({ query: { ids: ids.join(',') } }),
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    select: toRiskMap,
  });
}

export function petInvoicesQuery(petId: string) {
  const query = { petId, pageSize: PET_INVOICES_PAGE };
  return {
    queryKey: [...listInvoicesQueryKey({ query }), 'allPages'] as const,
    enabled: petId !== '',
    queryFn: async ({ signal }: Pick<QueryFunctionContext, 'signal'>): Promise<InvoiceSummaryResponse[]> => {
      const items: InvoiceSummaryResponse[] = [];
      for (let page = 1; ; page += 1) {
        const { data } = await listInvoices({ query: { ...query, page }, signal });
        items.push(...data.items);
        if (items.length >= Number(data.total) || data.items.length === 0) return items;
      }
    },
  };
}
