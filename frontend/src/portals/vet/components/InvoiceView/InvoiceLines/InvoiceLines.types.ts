import type { InvoiceDetailResponse } from '../../../../../api/generated';

export type Props = {
  invoice: InvoiceDetailResponse;
  busy: boolean;
  onRemove: (lineId: string) => void;
};
