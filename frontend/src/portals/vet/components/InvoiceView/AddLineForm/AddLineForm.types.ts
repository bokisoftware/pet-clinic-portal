import type { PriceListResponse } from '../../../../../api/generated';
import type { NewLine } from '../InvoiceView.types';

export type Props = {
  prices: PriceListResponse | undefined;
  currency: string;
  busy: boolean;
  onAdd: (line: NewLine, onAdded: () => void) => void;
};
