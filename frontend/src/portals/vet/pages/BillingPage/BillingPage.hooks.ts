import { useSearchParams } from 'react-router';
import { periodDates } from '../../../../components/ui/PeriodPicker/PeriodPicker.helpers';
import { REVENUE_PERIOD } from './BillingPage.constants';

export function useRevenueRange() {
  const [params] = useSearchParams();
  return { range: periodDates(params, REVENUE_PERIOD, 0) };
}
