import type { RevenueSummary } from '../../../../../api/generated';
import type { DateRange } from '../../../../../components/ui/DateRangeFilter/DateRangeFilter.types';

export type Props = {
  range: { from: string; to: string };
  today: string;
  onRange: (next: DateRange) => void;
  currency: string;
  months: RevenueSummary['months'] | undefined;
};
