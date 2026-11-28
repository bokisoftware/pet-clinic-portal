import type { RevenueSummary } from '../../../../../api/generated';

export type Props = {
  currency: string;
  months: RevenueSummary['months'] | undefined;
};
