import type { ReactNode } from 'react';
import type { InvoiceSummaryResponse } from '../../../../api/generated/billing';

export type Props = {
  invoices: InvoiceSummaryResponse[];
  showPet: boolean;
  searchable: boolean;
  emptyMessage: string;
  testId: string;
  toolbar?: ReactNode;
};
