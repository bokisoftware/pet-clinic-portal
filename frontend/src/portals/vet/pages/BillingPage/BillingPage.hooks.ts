import { useSearchParams } from 'react-router';
import type { DateRange } from '../../../../components/ui/DateRangeFilter/DateRangeFilter.types';
import { isoMonthsAgo } from './BillingPage.helpers';

export function useRevenueRange() {
  const [params, setParams] = useSearchParams();
  const today = new Date().toISOString().slice(0, 10);
  const range = { from: params.get('from') ?? isoMonthsAgo(5), to: params.get('to') ?? today };

  function setRange(next: DateRange) {
    const changed = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next))
      if (value === null) changed.delete(key);
      else changed.set(key, value);
    setParams(changed, { replace: true });
  }

  return { range, today, setRange };
}
